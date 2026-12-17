import { CartItem, CheckoutFormData, DeliveryMethod, PricingType, StoreSettings } from '../types/catalog';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatProductPrice(price: number, pricingType: PricingType): string {
  const formatted = formatRupiah(price);
  return pricingType === 'starting_from' ? `Mulai dari ${formatted}` : formatted;
}

export function normalizeWhatsAppNumber(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function getDeliveryMethodLabel(method: DeliveryMethod): string {
  switch (method) {
    case 'pickup':
      return 'Ambil di Workshop / Toko';
    case 'expedition':
      return 'Kirim Ekspedisi (JNE / J&T / Kargo)';
    case 'instant':
      return 'Kurir Instan (Area Cirebon & Sekitarnya)';
  }
}

export function buildWhatsAppOrderMessage(
  items: CartItem[],
  form: CheckoutFormData,
  settings: StoreSettings
): string {
  const readyItems = items.filter((item) => item.availabilityType === 'ready_stock');
  const preOrderItems = items.filter((item) => item.availabilityType === 'pre_order');

  const lines: string[] = [
    `Halo *${settings.storeName}*, saya ingin memesan produk berikut:`,
    '',
    `*Data Pemesan*`,
    `Nama: ${form.customerName.trim()}`,
    ...(form.customerWhatsApp?.trim()
      ? [`WhatsApp: ${form.customerWhatsApp.trim()}`]
      : []),
    `Pengiriman: ${getDeliveryMethodLabel(form.deliveryMethod)}`,
  ];

  if (form.deliveryMethod === 'pickup') {
    lines.push(`Lokasi Ambil: ${settings.storeAddress}`);
  } else if (form.address.trim()) {
    lines.push(`Alamat Tujuan: ${form.address.trim()}`);
  }

  if (form.additionalNotes.trim()) {
    lines.push(`Catatan Pembelian / Custom: ${form.additionalNotes.trim()}`);
  }

  if (readyItems.length > 0) {
    lines.push('', `*Item Ready Stock*`);
    readyItems.forEach((item, idx) => {
      const subtotal = item.unitPrice * item.quantity;
      const priceLabel =
        item.pricingType === 'starting_from'
          ? `Mulai ${formatRupiah(subtotal)}`
          : formatRupiah(subtotal);
      const variantLabel = [item.variantModel?.trim(), item.variantColor?.trim()]
        .filter(Boolean)
        .join(' · ');
      lines.push(
        `${idx + 1}. ${item.productName}${variantLabel ? ` [${variantLabel}]` : ''} (${item.quantity} pcs) — ${priceLabel}`
      );
      if (variantLabel) {
        lines.push(`   Varian: ${variantLabel} (${formatRupiah(item.unitPrice)}/pcs)`);
      }
      if (item.customNote.trim()) {
        lines.push(`   Catatan Custom: ${item.customNote.trim()}`);
      }
    });
  }

  if (preOrderItems.length > 0) {
    lines.push('', `*Item Pre-Order (Custom / Produksi)*`);
    preOrderItems.forEach((item, idx) => {
      const subtotal = item.unitPrice * item.quantity;
      const priceLabel =
        item.pricingType === 'starting_from'
          ? `Mulai ${formatRupiah(subtotal)}`
          : formatRupiah(subtotal);
      const variantLabel = [item.variantModel?.trim(), item.variantColor?.trim()]
        .filter(Boolean)
        .join(' · ');
      lines.push(
        `${idx + 1}. ${item.productName}${variantLabel ? ` [${variantLabel}]` : ''} (${item.quantity} pcs · Est. ${item.estimatedDays} hari) — ${priceLabel}`
      );
      if (variantLabel) {
        lines.push(`   Varian: ${variantLabel} (${formatRupiah(item.unitPrice)}/pcs)`);
      }
      if (item.customNote.trim()) {
        lines.push(`   Catatan Custom: ${item.customNote.trim()}`);
      }
    });
  }

  const totalEstimate = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const hasStartingPrice = items.some((item) => item.pricingType === 'starting_from');

  lines.push(
    '',
    `*Estimasi Total:* ${hasStartingPrice ? 'Mulai dari ' : ''}${formatRupiah(totalEstimate)}`,
    '',
    'Mohon konfirmasi ketersediaan, detail desain, serta ongkos kirimnya. Terima kasih.'
  );

  return lines.join('\n');
}

export function buildWhatsAppUrl(phoneNumber: string, message: string): string {
  const cleanNumber = normalizeWhatsAppNumber(phoneNumber);
  const encodedText = encodeURIComponent(message);
  if (!cleanNumber) {
    return `https://wa.me/?text=${encodedText}`;
  }
  return `https://wa.me/${cleanNumber}?text=${encodedText}`;
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export interface CustomOrderMessageInput {
  customerName: string;
  customerWhatsApp?: string;
  category: string;
  productType: string;
  dimension: string;
  colorTheme: string;
  material: string;
  designDetails: string;
  quantity: number;
  targetDate: string;
  deliveryMethod: DeliveryMethod;
  address: string;
}

export function buildCustomOrderWhatsAppMessage(
  input: CustomOrderMessageInput,
  settings: StoreSettings
): string {
  const lines: string[] = [
    `Halo *${settings.storeName}*, saya ingin mengajukan *Order Custom* dengan detail berikut:`,
    '',
    `*Data Pemesan*`,
    `Nama: ${input.customerName.trim() || '-'}`,
    ...(input.customerWhatsApp?.trim()
      ? [`WhatsApp: ${input.customerWhatsApp.trim()}`]
      : []),
    `Pengiriman: ${getDeliveryMethodLabel(input.deliveryMethod)}`,
  ];

  if (input.deliveryMethod === 'pickup') {
    lines.push(`Lokasi Ambil: ${settings.storeAddress}`);
  } else if (input.address.trim()) {
    lines.push(`Alamat Tujuan: ${input.address.trim()}`);
  }

  lines.push(
    '',
    `*Spesifikasi Order Custom*`,
    `1. Kategori: ${input.category}`,
    `2. Jenis Produk: ${input.productType}`,
    `3. Ukuran / Dimensi: ${input.dimension.trim() || 'Sesuai konsultasi'}`,
    `4. Nuansa Warna: ${input.colorTheme}`,
    `5. Material Pilihan: ${input.material}`,
    `6. Rencana Jumlah: ${input.quantity} pcs`
  );

  if (input.targetDate.trim()) {
    lines.push(`7. Target Kebutuhan: ${input.targetDate.trim()}`);
  }

  if (input.designDetails.trim()) {
    lines.push('', `*Detail Desain / Tulisan / Referensi:*`, input.designDetails.trim());
  }

  lines.push(
    '',
    'Mohon informasi estimasi biaya, lama pengerjaan, serta arahan untuk pengiriman desain/referensinya. Terima kasih.'
  );

  return lines.join('\n');
}
