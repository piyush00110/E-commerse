'use client';
import type { SubscriptionOrder } from './types';
import { formatMoney } from './constants';

/** Generates a client-side PDF invoice (no server round-trip / storage needed). */
export async function downloadInvoice(order: SubscriptionOrder, customerEmail?: string, planName?: string) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const left = 48; let y = 56;
  doc.setFontSize(20); doc.text('INVOICE', left, y); y += 22;
  doc.setFontSize(11); doc.setTextColor(90);
  doc.text(`Invoice / Order ID: ${order.id.slice(0, 8).toUpperCase()}`, left, y); y += 16;
  doc.text(`Date: ${order.created_at ? new Date(order.created_at).toLocaleString() : new Date().toLocaleString()}`, left, y); y += 16;
  if (customerEmail) { doc.text(`Billed to: ${customerEmail}`, left, y); y += 16; }
  if (planName) { doc.text(`Plan: ${planName}`, left, y); y += 16; }
  doc.text(`Payment: ${order.payment_provider}${order.payment_id ? ` · ${order.payment_id}` : ''}`, left, y); y += 28;
  doc.setTextColor(0); doc.setFontSize(12);
  doc.text('Description', left, y); doc.text('Amount', 460, y); y += 10;
  doc.setDrawColor(200); doc.line(left, y, 550, y); y += 24;
  doc.setFontSize(11);
  doc.text(planName || 'SaaS Plan / Subscription', left, y);
  doc.text(formatMoney(order.amount, order.currency), 460, y); y += 18;
  if (order.discount_amount) {
    doc.text(`Coupon discount (${order.coupon_code || ''})`, left, y);
    doc.text(`-${formatMoney(order.discount_amount, order.currency)}`, 460, y); y += 18;
  }
  y += 8; doc.setFontSize(13); doc.setTextColor(0);
  doc.text('Total paid', left, y); doc.text(formatMoney(order.amount, order.currency), 460, y); y += 30;
  doc.setFontSize(10); doc.setTextColor(120);
  doc.text('Thank you for your business. This document was generated electronically.', left, y);
  doc.save(`invoice-${order.id.slice(0, 8)}.pdf`);
}
export const printInvoiceHint = 'PDF generated locally in your browser.';
