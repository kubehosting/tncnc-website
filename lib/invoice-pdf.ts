import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import {
  amountInWords,
  documentTitle,
  formatDocDate,
  formatInr,
  gstSplit,
  isIntraState,
  type DocumentKind,
} from "@/lib/invoice-kind";
import { invoiceInclude } from "@/lib/invoices";
import { prisma } from "@/lib/prisma";
import { getSiteSettings, type SiteSettings } from "@/lib/site-settings";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 28;
const LEFT = MARGIN;
const RIGHT = PAGE_W - MARGIN;
const WIDTH = RIGHT - LEFT;
const FOOTER_Y = 36;
const INK: RGB = rgb(0.12, 0.12, 0.12);
const MUTED: RGB = rgb(0.38, 0.38, 0.38);
const LINE: RGB = rgb(0.72, 0.72, 0.72);
const HEADER_BG: RGB = rgb(0.93, 0.93, 0.93);
const TOTAL_BG: RGB = rgb(0.9, 0.9, 0.9);

type LoadedImage = { image: PDFImage; width: number; height: number };

type PdfInvoice = NonNullable<Awaited<ReturnType<typeof loadInvoice>>>;

async function loadInvoice(invoiceId: string) {
  return prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: invoiceInclude,
  });
}

function num(value: { toString(): string } | number | null | undefined) {
  if (value == null) {
    return 0;
  }
  return typeof value === "number" ? value : Number(value.toString());
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number) {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\r/g, "").split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of words) {
      const trial = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(trial, size) <= maxWidth) {
        current = trial;
        continue;
      }
      if (current) {
        lines.push(current);
      }
      if (font.widthOfTextAtSize(word, size) <= maxWidth) {
        current = word;
        continue;
      }
      let chunk = "";
      for (const ch of word) {
        const next = chunk + ch;
        if (font.widthOfTextAtSize(next, size) <= maxWidth) {
          chunk = next;
        } else {
          if (chunk) {
            lines.push(chunk);
          }
          chunk = ch;
        }
      }
      current = chunk;
    }
    if (current) {
      lines.push(current);
    }
  }
  return lines.length ? lines : [""];
}

function fitSize(srcW: number, srcH: number, boxW: number, boxH: number) {
  const scale = Math.min(boxW / srcW, boxH / srcH, 1);
  return { width: srcW * scale, height: srcH * scale };
}

function drawRight(
  page: PDFPage,
  text: string,
  right: number,
  y: number,
  size: number,
  font: PDFFont,
  color: RGB,
) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: right - width, y, size, font, color });
}

async function readLocalBytes(url: string) {
  const trimmed = url.trim();
  const candidates: string[] = [];
  let relative = trimmed;
  if (trimmed.startsWith("/api/media/")) {
    relative = `/uploads/${trimmed.slice("/api/media/".length)}`;
  }
  if (relative.startsWith("/uploads/")) {
    const rest = relative.slice("/uploads/".length);
    candidates.push(path.join(process.cwd(), "data", "uploads", rest));
    candidates.push(path.join(process.cwd(), "public", "uploads", rest));
  } else if (relative.startsWith("/")) {
    candidates.push(path.join(process.cwd(), "public", relative.slice(1)));
  }
  for (const file of candidates) {
    try {
      return new Uint8Array(await readFile(file));
    } catch {
      // try the next location
    }
  }
  return null;
}

async function toEmbeddable(bytes: Uint8Array) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    return { bytes, kind: "jpeg" as const };
  }
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50) {
    return { bytes, kind: "png" as const };
  }
  try {
    const sharp = (await import("sharp")).default;
    const png = await sharp(bytes).png().toBuffer();
    return { bytes: new Uint8Array(png), kind: "png" as const };
  } catch {
    return null;
  }
}

async function loadBytes(url: string | null | undefined) {
  if (!url?.trim()) {
    return null;
  }
  const trimmed = url.trim();
  let bytes = await readLocalBytes(trimmed);
  if (!bytes && /^https?:\/\//i.test(trimmed)) {
    try {
      const response = await fetch(trimmed, { signal: AbortSignal.timeout(8000) });
      if (response.ok) {
        bytes = new Uint8Array(await response.arrayBuffer());
      }
    } catch {
      return null;
    }
  }
  return bytes ? toEmbeddable(bytes) : null;
}

async function embedImage(doc: PDFDocument, url: string | null | undefined): Promise<LoadedImage | null> {
  const loaded = await loadBytes(url);
  if (!loaded) {
    return null;
  }
  try {
    const image = loaded.kind === "jpeg" ? await doc.embedJpg(loaded.bytes) : await doc.embedPng(loaded.bytes);
    return { image, width: image.width, height: image.height };
  } catch {
    return null;
  }
}

function letterhead(settings: SiteSettings) {
  return {
    name: settings.legalName.trim() || settings.companyName,
    address: (settings.legalAddress.trim() || settings.address).replace(/\r/g, ""),
    phone: settings.legalPhone.trim() || settings.phone,
    email: settings.legalEmail.trim() || settings.email,
    website: settings.website.replace(/^https?:\/\//i, ""),
    gstin: settings.gstin.trim(),
    logoUrl: settings.invoiceLogoUrl.trim(),
    stampUrl: settings.invoiceStampUrl.trim(),
  };
}

function termsFor(kind: DocumentKind, settings: SiteSettings) {
  if (kind === "QUOTATION") {
    return settings.quoteTerms;
  }
  if (kind === "PROFORMA") {
    return settings.proformaTerms;
  }
  return settings.invoiceTerms;
}

function partyLines(invoice: PdfInvoice) {
  const customer = invoice.customer;
  const lines = [
    customer.company || customer.name,
    customer.company && customer.name !== customer.company ? customer.name : "",
    customer.address || "",
    customer.phone ? `Phone: ${customer.phone}` : "",
    customer.email || "",
    customer.gstin ? `GSTIN: ${customer.gstin}` : "",
  ].filter(Boolean);
  return lines;
}

export async function buildInvoicePdf(invoiceId: string) {
  const invoice = await loadInvoice(invoiceId);
  if (!invoice) {
    return null;
  }
  const document = invoice;

  const settings = await getSiteSettings();
  const company = letterhead(settings);
  const kind = invoice.kind as DocumentKind;
  const taxRate = num(invoice.taxRate);
  const subtotal = num(invoice.subtotal);
  const taxAmount = num(invoice.taxAmount);
  const total = num(invoice.totalAmount);
  const paidStored = num(invoice.paidAmount);
  const paid = invoice.status === "PAID" && paidStored <= 0 ? total : paidStored;
  const balance = Math.max(total - paid, 0);
  const intra = isIntraState(invoice.placeOfSupply, company.gstin);
  const split = gstSplit(taxRate, intra);
  const cgstAmt = subtotal * (split.cgst / 100);
  const sgstAmt = subtotal * (split.sgst / 100);
  const igstAmt = subtotal * (split.igst / 100);
  const showTax = taxRate > 0 && taxAmount > 0;
  const boxed = kind !== "PROFORMA";

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const logo = await embedImage(doc, company.logoUrl);
  const stamp = await embedImage(doc, company.stampUrl);

  const itemPhotos = new Map<string, LoadedImage>();
  await Promise.all(
    invoice.items.map(async (item) => {
      const url = item.machine?.images[0]?.url;
      if (!url) {
        return;
      }
      const photo = await embedImage(doc, url);
      if (photo) {
        itemPhotos.set(item.id, photo);
      }
    }),
  );

  let page = doc.addPage([PAGE_W, PAGE_H]);
  let pageNo = 1;
  let y = PAGE_H - MARGIN;

  function strokeBorder() {
    if (!boxed) {
      return;
    }
    page.drawRectangle({
      x: 18,
      y: 18,
      width: PAGE_W - 36,
      height: PAGE_H - 36,
      borderColor: LINE,
      borderWidth: 0.8,
    });
  }

  function footer() {
    page.drawText(`Page ${pageNo}`, {
      x: RIGHT - font.widthOfTextAtSize(`Page ${pageNo}`, 8),
      y: 24,
      size: 8,
      font,
      color: MUTED,
    });
    if (company.website) {
      page.drawText(company.website, { x: LEFT, y: 24, size: 8, font, color: MUTED });
    }
  }

  function newPage(continuation = true) {
    footer();
    page = doc.addPage([PAGE_W, PAGE_H]);
    pageNo += 1;
    strokeBorder();
    y = PAGE_H - MARGIN - 8;
    if (continuation) {
      page.drawText(`${documentTitle(kind)}  ${document.invoiceNumber}  (continued)`, {
        x: LEFT,
        y,
        size: 9,
        font: bold,
        color: MUTED,
      });
      y -= 16;
    }
  }

  function ensure(space: number) {
    if (y - space < FOOTER_Y + 18) {
      newPage(true);
    }
  }

  function hline(at = y, color = LINE) {
    page.drawLine({
      start: { x: LEFT, y: at },
      end: { x: RIGHT, y: at },
      thickness: 0.6,
      color,
    });
  }

  strokeBorder();

  // Header
  const title = documentTitle(kind);
  const titleSize = kind === "PROFORMA" ? 16 : 18;
  const titleWidth = bold.widthOfTextAtSize(title, titleSize);
  page.drawText(title, {
    x: RIGHT - titleWidth,
    y: PAGE_H - 48,
    size: titleSize,
    font: bold,
    color: INK,
  });

  if (kind === "PROFORMA") {
    page.drawText(`# ${invoice.invoiceNumber}`, {
      x: RIGHT - font.widthOfTextAtSize(`# ${invoice.invoiceNumber}`, 10),
      y: PAGE_H - 64,
      size: 10,
      font,
      color: INK,
    });
    const dueLabel = `Balance Due`;
    const dueValue = `Rs. ${formatInr(balance || total)}`;
    const boxW = 132;
    page.drawRectangle({ x: RIGHT - boxW, y: PAGE_H - 108, width: boxW, height: 28, color: rgb(0.96, 0.93, 0.86) });
    page.drawText(dueLabel, {
      x: RIGHT - boxW + 8,
      y: PAGE_H - 92,
      size: 8,
      font: bold,
      color: MUTED,
    });
    page.drawText(dueValue, {
      x: RIGHT - font.widthOfTextAtSize(dueValue, 11) - 8,
      y: PAGE_H - 104,
      size: 11,
      font: bold,
      color: INK,
    });
  }

  if (logo) {
    const fitted = fitSize(logo.width, logo.height, 118, 46);
    page.drawImage(logo.image, {
      x: LEFT,
      y: PAGE_H - 36 - fitted.height,
      width: fitted.width,
      height: fitted.height,
    });
  }

  const nameX = LEFT;
  let infoY = PAGE_H - 92;
  page.drawText(company.name, { x: nameX, y: infoY, size: 12, font: bold, color: INK });
  infoY -= 12;
  for (const line of wrapText(company.address, font, 8, 260)) {
    page.drawText(line, { x: nameX, y: infoY, size: 8, font, color: INK });
    infoY -= 10;
  }
  if (company.gstin) {
    page.drawText(`GSTIN: ${company.gstin}`, { x: nameX, y: infoY, size: 8, font: bold, color: INK });
    infoY -= 10;
  }
  const contact = [company.phone && `Phone: ${company.phone}`, company.email, company.website]
    .filter(Boolean)
    .join("  ");
  for (const line of wrapText(contact, font, 8, 320)) {
    page.drawText(line, { x: nameX, y: infoY, size: 8, font, color: INK });
    infoY -= 10;
  }

  y = Math.min(infoY, PAGE_H - 118) - 6;
  hline(y + 8);

  if ((invoice.status === "PAID" || paid >= total) && kind === "TAX_INVOICE") {
    page.drawText("PAID", {
      x: 390,
      y: PAGE_H - 86,
      size: 28,
      font: bold,
      color: rgb(0.85, 0.2, 0.2),
      rotate: degrees(-18),
    });
  }

  if (kind === "QUOTATION") {
    drawMetaGridAt(page, font, bold, y, [
      [
        { label: "#", value: invoice.invoiceNumber },
        { label: "Date", value: formatDocDate(invoice.issuedAt) },
      ],
      [
        { label: "Place Of Supply", value: invoice.placeOfSupply },
        { label: "Reference", value: invoice.reference || "-" },
      ],
    ]);
    y -= 48;
  } else if (kind === "TAX_INVOICE") {
    drawMetaGridAt(page, font, bold, y, [
      [
        { label: "#", value: invoice.invoiceNumber },
        { label: "Date", value: formatDocDate(invoice.issuedAt) },
        { label: "Payment Terms", value: invoice.paymentTerms || "Due on Receipt" },
        { label: "Due Date", value: formatDocDate(invoice.dueAt ?? invoice.issuedAt) },
      ],
      [
        { label: "Place Of Supply", value: invoice.placeOfSupply },
        { label: "Sales person", value: invoice.salesperson || "-" },
      ],
    ]);
    y -= 48;
  } else {
    page.drawText(`Date: ${formatDocDate(invoice.issuedAt)}`, {
      x: RIGHT - font.widthOfTextAtSize(`Date: ${formatDocDate(invoice.issuedAt)}`, 9),
      y,
      size: 9,
      font,
      color: INK,
    });
    if (invoice.reference) {
      const ref = `Reference: ${invoice.reference}`;
      page.drawText(ref, {
        x: RIGHT - font.widthOfTextAtSize(ref, 9),
        y: y - 12,
        size: 9,
        font,
        color: INK,
      });
    }
    y -= 24;
  }

  // Bill To / Ship To
  const bill = partyLines(invoice);
  const colW = WIDTH / 2 - 6;
  const billLines = wrapText(bill.join("\n"), font, 9, colW - 8);
  const blockH = 16 + billLines.length * 11 + 10;
  ensure(blockH + 8);
  page.drawRectangle({ x: LEFT, y: y - 16, width: colW, height: 16, color: HEADER_BG });
  page.drawRectangle({ x: LEFT + colW + 12, y: y - 16, width: colW, height: 16, color: HEADER_BG });
  page.drawText("Bill To", { x: LEFT + 6, y: y - 12, size: 9, font: bold, color: INK });
  page.drawText("Ship To", { x: LEFT + colW + 18, y: y - 12, size: 9, font: bold, color: INK });
  y -= 28;
  billLines.forEach((line, index) => {
    const useBold = index === 0;
    page.drawText(line, { x: LEFT + 6, y, size: 9, font: useBold ? bold : font, color: INK });
    page.drawText(line, { x: LEFT + colW + 18, y, size: 9, font: useBold ? bold : font, color: INK });
    y -= 11;
  });
  y -= 10;

  type Col = { key: string; label: string; x: number; width: number; align: "left" | "right" | "center" };

  function columnsFor(): Col[] {
    if (kind === "PROFORMA") {
      return [
        { key: "no", label: "#", x: LEFT, width: 22, align: "center" },
        { key: "item", label: "Item & Description", x: LEFT + 22, width: WIDTH - 22 - 90, align: "left" },
        { key: "amt", label: "Amount", x: RIGHT - 90, width: 90, align: "right" },
      ];
    }
    if (kind === "TAX_INVOICE" || !showTax) {
      return [
        { key: "no", label: "#", x: LEFT, width: 22, align: "center" },
        { key: "item", label: "Item & Description", x: LEFT + 22, width: 248, align: "left" },
        { key: "hsn", label: "HSN/SAC", x: LEFT + 270, width: 58, align: "center" },
        { key: "qty", label: "Qty", x: LEFT + 328, width: 40, align: "center" },
        { key: "rate", label: "Rate", x: LEFT + 368, width: 72, align: "right" },
        { key: "amt", label: "Amount", x: RIGHT - 90, width: 90, align: "right" },
      ];
    }
    if (split.igst) {
      return [
        { key: "no", label: "#", x: LEFT, width: 18, align: "center" },
        { key: "item", label: "Item & Description", x: LEFT + 18, width: 168, align: "left" },
        { key: "hsn", label: "HSN/SAC", x: LEFT + 186, width: 48, align: "center" },
        { key: "qty", label: "Qty", x: LEFT + 234, width: 32, align: "center" },
        { key: "rate", label: "Rate", x: LEFT + 266, width: 62, align: "right" },
        { key: "igstp", label: "IGST %", x: LEFT + 328, width: 40, align: "center" },
        { key: "igsta", label: "IGST Amt", x: LEFT + 368, width: 70, align: "right" },
        { key: "amt", label: "Amount", x: RIGHT - 90, width: 90, align: "right" },
      ];
    }
    return [
      { key: "no", label: "#", x: LEFT, width: 16, align: "center" },
      { key: "item", label: "Item & Description", x: LEFT + 16, width: 148, align: "left" },
      { key: "hsn", label: "HSN/SAC", x: LEFT + 164, width: 44, align: "center" },
      { key: "qty", label: "Qty", x: LEFT + 208, width: 28, align: "center" },
      { key: "rate", label: "Rate", x: LEFT + 236, width: 54, align: "right" },
      { key: "cgstp", label: "CGST %", x: LEFT + 290, width: 36, align: "center" },
      { key: "cgsta", label: "CGST Amt", x: LEFT + 326, width: 54, align: "right" },
      { key: "sgstp", label: "SGST %", x: LEFT + 380, width: 36, align: "center" },
      { key: "sgsta", label: "SGST Amt", x: LEFT + 416, width: 54, align: "right" },
      { key: "amt", label: "Amount", x: RIGHT - 69, width: 69, align: "right" },
    ];
  }

  const cols = columnsFor();
  const itemCol = cols.find((col) => col.key === "item")!;
  const photoBox = kind === "PROFORMA" ? 52 : kind === "TAX_INVOICE" ? 46 : 38;

  function drawTableHead() {
    page.drawRectangle({ x: LEFT, y: y - 14, width: WIDTH, height: 18, color: HEADER_BG });
    for (const col of cols) {
      const labelY = y - 9;
      if (col.align === "right") {
        drawRight(page, col.label, col.x + col.width - 4, labelY, 7, bold, INK);
      } else if (col.align === "center") {
        const w = bold.widthOfTextAtSize(col.label, 7);
        page.drawText(col.label, { x: col.x + (col.width - w) / 2, y: labelY, size: 7, font: bold, color: INK });
      } else {
        page.drawText(col.label, { x: col.x + 4, y: labelY, size: 7, font: bold, color: INK });
      }
    }
    y -= 18;
    hline(y + 4);
  }

  ensure(40);
  drawTableHead();

  invoice.items.forEach((item, index) => {
    const photo = itemPhotos.get(item.id) ?? null;
    const qty = item.quantity;
    const rate = num(item.unitPrice);
    const line = num(item.lineTotal);
    const lineCgst = line * (split.cgst / 100);
    const lineSgst = line * (split.sgst / 100);
    const lineIgst = line * (split.igst / 100);
    const textX = photo ? itemCol.x + photoBox + 10 : itemCol.x + 4;
    const textW = itemCol.x + itemCol.width - textX - 4;
    const descLines = wrapText(item.description, bold, 8, textW).slice(0, 4);
    const extra = [`${qty} ${item.unit || "NOS"}`];
    if (item.machine?.sku) {
      extra.push(`SKU: ${item.machine.sku}`);
    }
    const extraLines = kind === "PROFORMA" ? wrapText(extra.join(" · "), font, 7, textW) : [];
    const textH = descLines.length * 10 + extraLines.length * 9;
    const rowH = Math.max(photo ? photoBox + 10 : 22, textH + 12);

    if (y - rowH < FOOTER_Y + 20) {
      hline(y);
      newPage(true);
      drawTableHead();
    }

    const rowTop = y;
    const rowBottom = y - rowH;
    if (index % 2 === 1) {
      page.drawRectangle({
        x: LEFT,
        y: rowBottom,
        width: WIDTH,
        height: rowH,
        color: rgb(0.98, 0.98, 0.98),
      });
    }

    const mid = rowBottom + (rowH - 8) / 2;
    const values: Record<string, string> = {
      no: String(index + 1),
      hsn: item.hsn || "-",
      qty: String(qty),
      rate: formatInr(rate),
      cgstp: split.cgst ? split.cgst.toFixed(0) : "",
      cgsta: split.cgst ? formatInr(lineCgst) : "",
      sgstp: split.sgst ? split.sgst.toFixed(0) : "",
      sgsta: split.sgst ? formatInr(lineSgst) : "",
      igstp: split.igst ? split.igst.toFixed(0) : "",
      igsta: split.igst ? formatInr(lineIgst) : "",
      amt: formatInr(line),
    };

    for (const col of cols) {
      if (col.key === "item") {
        continue;
      }
      const text = values[col.key] ?? "";
      if (!text) {
        continue;
      }
      if (col.align === "right") {
        drawRight(page, text, col.x + col.width - 4, mid, 8, font, INK);
      } else if (col.align === "center") {
        const w = font.widthOfTextAtSize(text, 8);
        page.drawText(text, { x: col.x + (col.width - w) / 2, y: mid, size: 8, font, color: INK });
      } else {
        page.drawText(text, { x: col.x + 4, y: mid, size: 8, font, color: INK });
      }
    }

    if (photo) {
      const fitted = fitSize(photo.width, photo.height, photoBox, photoBox);
      page.drawRectangle({
        x: itemCol.x + 4,
        y: rowTop - 6 - photoBox,
        width: photoBox,
        height: photoBox,
        borderColor: LINE,
        borderWidth: 0.4,
      });
      page.drawImage(photo.image, {
        x: itemCol.x + 4 + (photoBox - fitted.width) / 2,
        y: rowTop - 6 - photoBox + (photoBox - fitted.height) / 2,
        width: fitted.width,
        height: fitted.height,
      });
    }

    let textY = rowTop - 14;
    descLines.forEach((lineText) => {
      page.drawText(lineText, { x: textX, y: textY, size: 8, font: bold, color: INK });
      textY -= 10;
    });
    extraLines.forEach((lineText) => {
      page.drawText(lineText, { x: textX, y: textY, size: 7, font, color: MUTED });
      textY -= 9;
    });

    y = rowBottom;
    hline(y);
  });

  y -= 8;

  // Totals + amount in words
  const totals: Array<[string, string, boolean]> = [["Sub Total", formatInr(subtotal), false]];
  if (showTax && split.cgst) {
    totals.push([`CGST${split.cgst ? ` (${split.cgst}%)` : ""}`, formatInr(cgstAmt), false]);
    totals.push([`SGST${split.sgst ? ` (${split.sgst}%)` : ""}`, formatInr(sgstAmt), false]);
  } else if (showTax && split.igst) {
    totals.push([`IGST (${split.igst}%)`, formatInr(igstAmt), false]);
  } else if (showTax) {
    totals.push([`GST (${taxRate}%)`, formatInr(taxAmount), false]);
  }
  totals.push(["Total", `Rs. ${formatInr(total)}`, true]);
  if (kind === "TAX_INVOICE") {
    totals.push(["Payment Made", formatInr(paid), false]);
    totals.push(["Balance Due", `Rs. ${formatInr(balance)}`, true]);
  }

  const totalsH = totals.length * 16 + 8;
  ensure(totalsH + 28);
  const words = wrapText(amountInWords(total), font, 9, WIDTH - 220);
  const wordsTop = y;
  page.drawText("Total In Words", { x: LEFT, y, size: 8, font: bold, color: MUTED });
  y -= 12;
  for (const line of words) {
    page.drawText(line, { x: LEFT, y, size: 9, font: bold, color: INK });
    y -= 11;
  }

  let ty = wordsTop;
  const labelX = RIGHT - 200;
  const valueRight = RIGHT - 6;
  for (const [label, value, emphasize] of totals) {
    if (emphasize) {
      page.drawRectangle({ x: labelX - 8, y: ty - 4, width: 208, height: 16, color: TOTAL_BG });
    }
    page.drawText(label, { x: labelX, y: ty, size: 9, font: emphasize ? bold : font, color: INK });
    drawRight(page, value, valueRight, ty, 9, emphasize ? bold : font, INK);
    ty -= 16;
  }
  y = Math.min(y, ty) - 10;

  if (invoice.notes) {
    ensure(36);
    page.drawText("Notes", { x: LEFT, y, size: 9, font: bold, color: INK });
    y -= 12;
    for (const line of wrapText(invoice.notes, font, 8, WIDTH)) {
      ensure(12);
      page.drawText(line, { x: LEFT, y, size: 8, font, color: INK });
      y -= 11;
    }
    y -= 6;
  }

  const bankLines = [
    settings.bankAccountName && `Account holder: ${settings.bankAccountName}`,
    settings.bankAccountNumber && `Account Number: ${settings.bankAccountNumber}`,
    settings.bankIfsc && `IFSC: ${settings.bankIfsc}`,
    settings.bankName && `Bank: ${settings.bankName}`,
    settings.bankBranch && `Branch: ${settings.bankBranch}`,
    settings.bankAccountType && `Account type: ${settings.bankAccountType}`,
  ].filter(Boolean) as string[];

  if (bankLines.length && kind !== "PROFORMA") {
    ensure(20 + bankLines.length * 11);
    page.drawText("Bank Details", { x: LEFT, y, size: 9, font: bold, color: INK });
    y -= 13;
    for (const line of bankLines) {
      page.drawText(line, { x: LEFT, y, size: 8, font, color: INK });
      y -= 11;
    }
    y -= 6;
  }

  const terms = termsFor(kind, settings)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const signW = 160;
  const signX = RIGHT - signW;
  const stampFit = stamp ? fitSize(stamp.width, stamp.height, 140, 56) : { width: 0, height: 40 };
  const signH = 18 + stampFit.height + 16;
  const termsH = terms.length ? 16 + terms.length * 11 : 0;
  const footerH = Math.max(termsH, signH, 72);
  ensure(footerH + 4);
  const footerTop = y;
  if (terms.length) {
    page.drawText("Terms & Conditions", { x: LEFT, y: footerTop, size: 9, font: bold, color: INK });
    let termY = footerTop - 13;
    for (const line of terms) {
      page.drawText(line, { x: LEFT, y: termY, size: 8, font, color: INK });
      termY -= 11;
    }
  }
  page.drawText("Authorized Signature", { x: signX, y: footerTop, size: 8, font: bold, color: MUTED });
  if (stamp) {
    page.drawImage(stamp.image, {
      x: signX,
      y: footerTop - 10 - stampFit.height,
      width: stampFit.width,
      height: stampFit.height,
    });
    page.drawText(company.name, {
      x: signX,
      y: footerTop - 14 - stampFit.height - 10,
      size: 8,
      font: bold,
      color: INK,
    });
  } else {
    page.drawLine({
      start: { x: signX, y: footerTop - 42 },
      end: { x: RIGHT, y: footerTop - 42 },
      thickness: 0.6,
      color: LINE,
    });
    page.drawText(company.name, { x: signX, y: footerTop - 56, size: 8, font: bold, color: INK });
  }
  y = footerTop - footerH - 4;

  if (kind === "TAX_INVOICE" && showTax) {
    footer();
    page = doc.addPage([PAGE_W, PAGE_H]);
    pageNo += 1;
    strokeBorder();
    y = PAGE_H - 48;
    page.drawText("HSN/SAC summary", { x: LEFT, y, size: 12, font: bold, color: INK });
    y -= 10;
    page.drawText(invoice.invoiceNumber, { x: LEFT, y, size: 9, font, color: MUTED });
    y -= 20;

    const hsnCols: Col[] = split.igst
      ? [
          { key: "hsn", label: "HSN/SAC", x: LEFT, width: 100, align: "left" },
          { key: "taxable", label: "Taxable", x: LEFT + 100, width: 120, align: "right" },
          { key: "igstp", label: "IGST %", x: LEFT + 240, width: 80, align: "center" },
          { key: "igsta", label: "IGST Amt", x: RIGHT - 120, width: 120, align: "right" },
        ]
      : [
          { key: "hsn", label: "HSN/SAC", x: LEFT, width: 80, align: "left" },
          { key: "taxable", label: "Taxable", x: LEFT + 80, width: 90, align: "right" },
          { key: "cgstp", label: "CGST %", x: LEFT + 170, width: 55, align: "center" },
          { key: "cgsta", label: "CGST Amt", x: LEFT + 225, width: 80, align: "right" },
          { key: "sgstp", label: "SGST %", x: LEFT + 305, width: 55, align: "center" },
          { key: "sgsta", label: "SGST Amt", x: RIGHT - 90, width: 90, align: "right" },
        ];
    page.drawRectangle({ x: LEFT, y: y - 14, width: WIDTH, height: 18, color: HEADER_BG });
    for (const col of hsnCols) {
      if (col.align === "right") {
        drawRight(page, col.label, col.x + col.width - 4, y - 9, 7, bold, INK);
      } else if (col.align === "center") {
        const w = bold.widthOfTextAtSize(col.label, 7);
        page.drawText(col.label, { x: col.x + (col.width - w) / 2, y: y - 9, size: 7, font: bold, color: INK });
      } else {
        page.drawText(col.label, { x: col.x + 4, y: y - 9, size: 7, font: bold, color: INK });
      }
    }
    y -= 18;

    const grouped = new Map<string, { taxable: number; cgst: number; sgst: number; igst: number }>();
    for (const item of invoice.items) {
      const key = item.hsn?.trim() || "-";
      const line = num(item.lineTotal);
      const current = grouped.get(key) ?? { taxable: 0, cgst: 0, sgst: 0, igst: 0 };
      current.taxable += line;
      current.cgst += line * (split.cgst / 100);
      current.sgst += line * (split.sgst / 100);
      current.igst += line * (split.igst / 100);
      grouped.set(key, current);
    }

    const valuesFor = (row: { taxable: number; cgst: number; sgst: number; igst: number }) =>
      ({
        hsn: "",
        taxable: formatInr(row.taxable),
        cgstp: split.cgst ? String(split.cgst) : "-",
        cgsta: formatInr(row.cgst),
        sgstp: split.sgst ? String(split.sgst) : "-",
        sgsta: formatInr(row.sgst),
        igstp: split.igst ? String(split.igst) : "-",
        igsta: formatInr(row.igst),
      }) as Record<string, string>;

    for (const [hsn, row] of grouped) {
      const values = valuesFor(row);
      values.hsn = hsn;
      for (const col of hsnCols) {
        const text = values[col.key] ?? "";
        if (col.align === "right") {
          drawRight(page, text, col.x + col.width - 4, y - 12, 8, font, INK);
        } else if (col.align === "center") {
          const w = font.widthOfTextAtSize(text, 8);
          page.drawText(text, { x: col.x + (col.width - w) / 2, y: y - 12, size: 8, font, color: INK });
        } else {
          page.drawText(text, { x: col.x + 4, y: y - 12, size: 8, font, color: INK });
        }
      }
      y -= 18;
      hline(y + 4);
    }
  }

  footer();

  return {
    bytes: await doc.save(),
    filename: `${invoice.invoiceNumber}.pdf`,
    invoice,
  };
}

function drawMetaGridAt(
  page: PDFPage,
  font: PDFFont,
  bold: PDFFont,
  y: number,
  rows: Array<Array<{ label: string; value: string }>>,
) {
  const rowH = 20;
  rows.forEach((cells, rowIndex) => {
    const cellW = WIDTH / cells.length;
    cells.forEach((cell, cellIndex) => {
      const x = LEFT + cellW * cellIndex;
      const top = y - rowIndex * rowH;
      page.drawRectangle({
        x,
        y: top - rowH,
        width: cellW,
        height: rowH,
        borderColor: LINE,
        borderWidth: 0.5,
      });
      page.drawText(cell.label, { x: x + 4, y: top - 8, size: 6, font, color: MUTED });
      page.drawText(cell.value, { x: x + 4, y: top - 17, size: 8, font: bold, color: INK });
    });
  });
}
