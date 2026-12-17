import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bike,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  MessageCircle,
  Minus,
  PackageCheck,
  PackageX,
  Plus,
  ShoppingBag,
  Star,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  CartItem,
  CheckoutFormData,
  DeliveryMethod,
  MAX_PRODUCT_IMAGES,
  Product,
} from '../types/catalog';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  createId,
  formatProductPrice,
  formatRupiah,
} from '../utils/formatters';
import {
  formatVariantLabel,
  hasDifferentVariantPrices,
  normalizeProductVariants,
} from '../utils/variantHelpers';
import { ResilientImage } from './ResilientImage';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
}

const DIRECT_DELIVERY_OPTIONS: Array<{
  id: DeliveryMethod;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'pickup',
    title: 'Ambil di Workshop/Toko',
    subtitle: 'Tanpa ongkos kirim · Cek langsung',
    icon: Store,
  },
  {
    id: 'expedition',
    title: 'Kirim Ekspedisi (JNE/J&T/dll)',
    subtitle: 'Pengiriman luar kota & seluruh Indonesia',
    icon: Truck,
  },
  {
    id: 'instant',
    title: 'Kurir Instan',
    subtitle: 'Antar cepat area Cirebon & sekitarnya',
    icon: Bike,
  },
];

export const ProductDetailModal: React.FC<ProductDetailModalProps> = React.memo(({ product, onClose }) => {
  const {
    addToCart,
    recordOrderDraft,
    markOrderDraftSent,
    settings,
    userProfile,
    showToast,
  } = useStore();

  const [renderedProduct, setRenderedProduct] = useState<Product | null>(product);
  const [isSheetVisible, setIsSheetVisible] = useState(false);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const [isDragClosing, setIsDragClosing] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [activeSlide, setActiveSlide] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);

  // State Pesan Langsung (Direct Order via WhatsApp)
  const [isDirectOrderOpen, setIsDirectOrderOpen] = useState(false);
  const [directPreviewOpen, setDirectPreviewOpen] = useState(false);
  const [directDraftId, setDirectDraftId] = useState<string | null>(null);
  const [directCopied, setDirectCopied] = useState(false);
  const [directFormError, setDirectFormError] = useState('');
  const [directForm, setDirectForm] = useState<CheckoutFormData>({
    customerName: userProfile?.name ?? '',
    customerWhatsApp: userProfile?.whatsapp ?? '',
    deliveryMethod: 'expedition',
    address: '',
    additionalNotes: '',
  });

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const sheetDragRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    axis: 'undecided' | 'vertical' | 'horizontal';
    fromHeader: boolean;
  } | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const variantStripRef = useRef<HTMLDivElement | null>(null);
  const thumbnailRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const isClosingRef = useRef(false);
  const dragOffsetYRef = useRef(0);

  const clearDragInlineStyles = useCallback(() => {
    if (dragRafRef.current !== null) {
      window.cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    dragOffsetYRef.current = 0;
    if (panelRef.current) {
      panelRef.current.style.transform = '';
    }
    if (backdropRef.current) {
      backdropRef.current.style.opacity = '';
    }
  }, []);

  const scheduleDragVisualUpdate = useCallback((nextY: number) => {
    dragOffsetYRef.current = nextY;
    if (dragRafRef.current !== null) return;

    dragRafRef.current = window.requestAnimationFrame(() => {
      dragRafRef.current = null;
      const y = dragOffsetYRef.current;
      if (panelRef.current) {
        panelRef.current.style.transform = `translate3d(0, ${y}px, 0)`;
      }
      if (backdropRef.current) {
        backdropRef.current.style.opacity = String(
          y > 0 ? Math.max(0.18, 1 - y / 380) : 1
        );
      }
    });
  }, []);

  const clearPendingClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useLayoutEffect(() => {
    if (product) {
      const isAlreadyOpenSameProduct =
        renderedProduct !== null &&
        renderedProduct.id === product.id &&
        !isClosingRef.current;

      if (isAlreadyOpenSameProduct) {
        setRenderedProduct(product);
        return;
      }

      clearPendingClose();
      clearDragInlineStyles();
      isClosingRef.current = false;
      setRenderedProduct(product);
      setIsSheetVisible(false);
      setIsDraggingSheet(false);
      setIsDragClosing(false);

      const initialVariants = normalizeProductVariants(product.variants);
      const defaultVariant =
        product.availabilityType === 'ready_stock'
          ? initialVariants.find((v) => v.stock > 0) ?? initialVariants[0] ?? null
          : initialVariants[0] ?? null;

      setSelectedVariantId(defaultVariant ? defaultVariant.id : null);

      const minQty = product.availabilityType === 'pre_order' ? Math.max(1, product.minOrder) : 1;
      setQuantity(minQty);

      const baseImages = (product.images ?? [])
        .filter((img) => typeof img === 'string' && img.trim().length > 0)
        .slice(0, MAX_PRODUCT_IMAGES);
      const combinedImages = [...baseImages];
      initialVariants.forEach((v) => {
        const vImg = v.image_url?.trim();
        if (vImg && !combinedImages.includes(vImg)) {
          combinedImages.push(vImg);
        }
      });
      const defaultVariantImg = defaultVariant?.image_url?.trim();
      const initialSlideIdx = defaultVariantImg ? combinedImages.indexOf(defaultVariantImg) : -1;
      setActiveSlide(initialSlideIdx >= 0 ? initialSlideIdx : 0);

      setIsDirectOrderOpen(false);
      setDirectPreviewOpen(false);
      setDirectDraftId(null);
      setDirectFormError('');
      return;
    }

    if (!renderedProduct || isClosingRef.current) {
      return;
    }

    isClosingRef.current = true;
    clearDragInlineStyles();
    setIsDraggingSheet(false);
    setIsDragClosing(false);
    setIsSheetVisible(false);
    clearPendingClose();
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      isClosingRef.current = false;
      setRenderedProduct(null);
      setIsDirectOrderOpen(false);
      setDirectPreviewOpen(false);
      setDirectDraftId(null);
    }, 320);
  }, [product, renderedProduct, clearPendingClose, clearDragInlineStyles]);

  useEffect(() => {
    if (!product || !renderedProduct || isSheetVisible || isClosingRef.current) {
      return;
    }

    if (panelRef.current) {
      void panelRef.current.offsetHeight;
    }

    const rafId = window.requestAnimationFrame(() => {
      setIsSheetVisible(true);
    });

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [product, renderedProduct, isSheetVisible]);

  useLayoutEffect(() => {
    if (!isDraggingSheet) {
      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
      if (panelRef.current) {
        panelRef.current.style.transform = '';
      }
      if (backdropRef.current) {
        backdropRef.current.style.opacity = '';
      }
    }
  }, [isDraggingSheet]);

  useEffect(() => {
    return () => {
      clearPendingClose();
      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
      }
    };
  }, [clearPendingClose]);

  useEffect(() => {
    if (!userProfile) return;
    setDirectForm((prev) => ({
      ...prev,
      customerName: prev.customerName.trim() ? prev.customerName : userProfile.name,
      customerWhatsApp: prev.customerWhatsApp?.trim()
        ? prev.customerWhatsApp
        : userProfile.whatsapp,
    }));
  }, [userProfile]);

  const handleRequestClose = useCallback(
    (fromDrag = false) => {
      if (isClosingRef.current) return;
      isClosingRef.current = true;
      clearPendingClose();
      dragOffsetYRef.current = 0;
      setIsDraggingSheet(false);
      setIsDragClosing(fromDrag);
      setIsSheetVisible(false);

      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        isClosingRef.current = false;
        setIsDragClosing(false);
        setRenderedProduct(null);
        setIsDirectOrderOpen(false);
        setDirectPreviewOpen(false);
        setDirectDraftId(null);
        onClose();
      }, 320);
    },
    [clearPendingClose, onClose]
  );

  const variants = useMemo(
    () => (renderedProduct ? normalizeProductVariants(renderedProduct.variants) : []),
    [renderedProduct]
  );

  const galleryImages = useMemo(() => {
    if (!renderedProduct) return [];
    const baseImages = (renderedProduct.images ?? [])
      .filter((img) => typeof img === 'string' && img.trim().length > 0)
      .slice(0, MAX_PRODUCT_IMAGES);

    const combined = [...baseImages];
    variants.forEach((v) => {
      const vImg = v.image_url?.trim();
      if (vImg && !combined.includes(vImg)) {
        combined.push(vImg);
      }
    });

    return combined.length > 0 ? combined : [''];
  }, [renderedProduct, variants]);

  const hasVariants = variants.length > 0;
  const hasVariedVariantPrices = useMemo(
    () => hasDifferentVariantPrices(variants),
    [variants]
  );

  const selectedVariant = useMemo(() => {
    if (!hasVariants) return null;
    return variants.find((v) => v.id === selectedVariantId) ?? variants[0] ?? null;
  }, [hasVariants, variants, selectedVariantId]);

  const directOrderItems = useMemo<CartItem[]>(() => {
    if (!renderedProduct || renderedProduct.availabilityType === 'out_of_stock') return [];
    const itemAvailability: 'ready_stock' | 'pre_order' =
      renderedProduct.availabilityType === 'ready_stock' ? 'ready_stock' : 'pre_order';
    const effectivePrice = selectedVariant ? selectedVariant.price : renderedProduct.price;
    const effectiveStock = selectedVariant ? selectedVariant.stock : renderedProduct.stock;
    const safeMin = itemAvailability === 'pre_order' ? Math.max(1, renderedProduct.minOrder) : 1;
    const activeItemImage =
      selectedVariant?.image_url?.trim() || renderedProduct.images[0] || galleryImages[0] || '';

    return [
      {
        cartItemId: createId('direct'),
        productId: renderedProduct.id,
        productName: renderedProduct.name,
        productImage: activeItemImage,
        category: renderedProduct.category,
        availabilityType: itemAvailability,
        pricingType: renderedProduct.pricingType,
        unitPrice: effectivePrice,
        quantity: Math.max(safeMin, quantity),
        minOrder: safeMin,
        maxStock: effectiveStock,
        estimatedDays: renderedProduct.estimatedDays,
        customNote: '',
        variantId: selectedVariant?.id,
        variantModel: selectedVariant?.model,
        variantColor: selectedVariant?.color,
      },
    ];
  }, [renderedProduct, selectedVariant, galleryImages, quantity]);

  const directWhatsAppMessage = useMemo(
    () => buildWhatsAppOrderMessage(directOrderItems, directForm, settings),
    [directOrderItems, directForm, settings]
  );

  const directWhatsAppUrl = useMemo(
    () => buildWhatsAppUrl(settings.whatsappNumber, directWhatsAppMessage),
    [settings.whatsappNumber, directWhatsAppMessage]
  );

  const totalSlides = galleryImages.length;
  const hasMultipleImages = totalSlides > 1;
  const safeSlideIndex = Math.max(0, Math.min(totalSlides - 1, activeSlide));

  useEffect(() => {
    if (!renderedProduct) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleRequestClose();
      } else if (!isDirectOrderOpen && hasMultipleImages && e.key === 'ArrowLeft') {
        setActiveSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
      } else if (!isDirectOrderOpen && hasMultipleImages && e.key === 'ArrowRight') {
        setActiveSlide((prev) => (prev + 1) % totalSlides);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [renderedProduct, handleRequestClose, hasMultipleImages, totalSlides, isDirectOrderOpen]);

  useEffect(() => {
    if (!renderedProduct || isDirectOrderOpen || !hasMultipleImages) return;
    const activeThumb = thumbnailRefs.current[safeSlideIndex];
    if (activeThumb && typeof activeThumb.scrollIntoView === 'function') {
      activeThumb.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [safeSlideIndex, isDirectOrderOpen, hasMultipleImages, renderedProduct]);

  if (!renderedProduct) return null;

  const isReady = renderedProduct.availabilityType === 'ready_stock';
  const isPreOrder = renderedProduct.availabilityType === 'pre_order';
  const isOut = renderedProduct.availabilityType === 'out_of_stock';

  const activeUnitPrice = selectedVariant ? selectedVariant.price : renderedProduct.price;
  const activeStock = selectedVariant ? selectedVariant.stock : renderedProduct.stock;
  const isSelectedVariantOut = isReady && hasVariants && selectedVariant !== null && activeStock <= 0;
  const isPurchaseBlocked = isOut || isSelectedVariantOut;
  const hasNumericPrice = activeUnitPrice > 0;

  const minQty = isPreOrder ? Math.max(1, renderedProduct.minOrder) : 1;
  const maxQty = isReady && activeStock > 0 ? activeStock : 9999;
  const selectedVariantText = formatVariantLabel(selectedVariant);

  const handleSelectVariant = (variantId: string, targetEl?: HTMLElement | null) => {
    setSelectedVariantId(variantId);
    const nextVar = variants.find((v) => v.id === variantId);
    if (isReady && nextVar && nextVar.stock > 0) {
      setQuantity((prev) => Math.max(1, Math.min(prev, nextVar.stock)));
    }
    const nextVariantImg = nextVar?.image_url?.trim();
    if (nextVariantImg) {
      const targetSlideIndex = galleryImages.indexOf(nextVariantImg);
      if (targetSlideIndex >= 0) {
        setActiveSlide(targetSlideIndex);
      }
    }
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  };

  const handleScrollVariantStrip = (direction: 'left' | 'right') => {
    const container = variantStripRef.current;
    if (!container) return;
    const distance = Math.max(180, Math.round(container.clientWidth * 0.65));
    container.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const handleDecrease = () => {
    setQuantity((prev) => Math.max(minQty, prev - 1));
  };

  const handleIncrease = () => {
    setQuantity((prev) => Math.min(maxQty, prev + 1));
  };

  const handlePrevSlide = () => {
    if (!hasMultipleImages) return;
    setActiveSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  const handleNextSlide = () => {
    if (!hasMultipleImages) return;
    setActiveSlide((prev) => (prev + 1) % totalSlides);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!hasMultipleImages || e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!hasMultipleImages || !touchStartRef.current || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        handleNextSlide();
      } else {
        handlePrevSlide();
      }
    }
  };

  const handleSheetTouchStart = (
    e: React.TouchEvent<HTMLDivElement>,
    fromHeader: boolean
  ) => {
    if (isClosingRef.current || e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest(
        'input, textarea, button, [data-horizontal-scroll="true"], [data-inner-scroll="true"]'
      )
    ) {
      return;
    }

    const scrollTop = scrollContainerRef.current?.scrollTop ?? 0;
    if (!fromHeader && scrollTop > 2) return;

    sheetDragRef.current = {
      startX: e.touches[0].clientX,
      startY: e.touches[0].clientY,
      startTime: performance.now(),
      axis: 'undecided',
      fromHeader,
    };
  };

  const handleSheetTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const drag = sheetDragRef.current;
    if (!drag || e.touches.length !== 1) return;

    const dx = e.touches[0].clientX - drag.startX;
    const dy = e.touches[0].clientY - drag.startY;

    if (drag.axis === 'undecided') {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;

      if (Math.abs(dx) > Math.abs(dy) * 1.1) {
        drag.axis = 'horizontal';
        return;
      }

      const scrollTop = scrollContainerRef.current?.scrollTop ?? 0;
      if (!drag.fromHeader && (dy <= 0 || scrollTop > 2)) {
        sheetDragRef.current = null;
        return;
      }

      drag.axis = 'vertical';
      setIsDraggingSheet(true);
    }

    if (drag.axis === 'vertical') {
      const nextY = dy >= 0 ? dy : Math.max(-14, dy * 0.1);
      scheduleDragVisualUpdate(nextY);
    }
  };

  const handleSheetTouchEnd = () => {
    const drag = sheetDragRef.current;
    sheetDragRef.current = null;
    if (!drag || drag.axis !== 'vertical') return;

    const elapsed = Math.max(16, performance.now() - drag.startTime);
    const currentY = dragOffsetYRef.current;
    const velocity = currentY / elapsed;

    if (currentY > 95 || (velocity > 0.48 && currentY > 28)) {
      handleRequestClose(true);
      return;
    }

    dragOffsetYRef.current = 0;
    setIsDraggingSheet(false);
  };

  const handleAddToCart = () => {
    if (isPurchaseBlocked) return;
    addToCart(renderedProduct, quantity, '', selectedVariant);
    handleRequestClose();
  };

  const handleOpenDirectOrder = () => {
    if (isPurchaseBlocked) return;
    setDirectFormError('');
    setDirectPreviewOpen(false);
    setIsDirectOrderOpen(true);
  };

  const handleProceedDirectOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!directForm.customerName.trim()) {
      setDirectFormError('Mohon isi nama pemesan terlebih dahulu.');
      return;
    }
    if (directForm.deliveryMethod !== 'pickup' && !directForm.address.trim()) {
      setDirectFormError('Mohon isi alamat pengiriman untuk metode kirim yang dipilih.');
      return;
    }
    setDirectFormError('');

    const item = directOrderItems[0];
    if (!item) return;

    const varText = [item.variantModel?.trim(), item.variantColor?.trim()]
      .filter(Boolean)
      .join(' · ');

    const draftId = recordOrderDraft({
      customerName: directForm.customerName.trim(),
      deliveryMethod: directForm.deliveryMethod,
      address:
        directForm.deliveryMethod === 'pickup'
          ? settings.storeAddress
          : directForm.address.trim(),
      totalItemsCount: item.quantity,
      readyStockCount: item.availabilityType === 'ready_stock' ? 1 : 0,
      preOrderCount: item.availabilityType === 'pre_order' ? 1 : 0,
      totalEstimate: item.unitPrice * item.quantity,
      hasStartingPrice: item.pricingType === 'starting_from',
      additionalNotes: directForm.additionalNotes.trim() || undefined,
      itemSummaries: [
        `${item.productName}${varText ? ` [${varText}]` : ''} (${item.quantity} pcs)`,
      ],
      items: [
        {
          product_id: item.productId,
          product_name: item.productName,
          quantity: item.quantity,
          price: item.unitPrice,
          variant_id: item.variantId ?? null,
          model: item.variantModel ?? null,
          color: item.variantColor ?? null,
          custom_note: directForm.additionalNotes.trim() || null,
        },
      ],
      whatsappMessage: directWhatsAppMessage,
      whatsappUrl: directWhatsAppUrl,
      status: 'draft',
    });

    setDirectDraftId(draftId);
    setDirectPreviewOpen(true);
  };

  const handleCopyDirectMessage = async () => {
    try {
      await navigator.clipboard.writeText(directWhatsAppMessage);
      setDirectCopied(true);
      showToast('Teks pesanan langsung disalin ke clipboard', 'success');
      window.setTimeout(() => setDirectCopied(false), 2000);
    } catch {
      showToast('Tidak dapat menyalin otomatis, silakan salin manual.', 'warning');
    }
  };

  const estimatedLineTotal = activeUnitPrice * quantity;

  return (
    <div
      className={`fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 ${
        isSheetVisible ? '' : 'pointer-events-none'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      {/* Dedicated Hardware-Accelerated Backdrop Scrim */}
      <div
        ref={backdropRef}
        aria-hidden="true"
        onClick={() => handleRequestClose()}
        className={`bottom-sheet-backdrop absolute inset-0 bg-black/80 ${
          isSheetVisible ? 'is-open' : 'pointer-events-none'
        } ${isDraggingSheet ? 'is-dragging' : ''}`}
      />

      {/* Hardware-Accelerated Bottom Sheet Panel */}
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className={`bottom-sheet-panel relative z-10 w-full sm:max-w-3xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#101520] border-t sm:border border-white/15 shadow-2xl overflow-hidden ${
          isSheetVisible ? 'is-open' : ''
        } ${isDragClosing ? 'is-drag-closing' : ''} ${isDraggingSheet ? 'is-dragging' : ''}`}
      >
        {/* Top Handle Bar & Sheet Close Header (supports direct swipe-down) */}
        <div
          onTouchStart={(e) => handleSheetTouchStart(e, true)}
          onTouchMove={handleSheetTouchMove}
          onTouchEnd={handleSheetTouchEnd}
          onTouchCancel={handleSheetTouchEnd}
          className="shrink-0 relative flex items-start sm:items-center justify-between gap-2.5 px-4 sm:px-6 pt-3.5 pb-2.5 bg-[#0D111A] border-b border-white/[0.08] touch-none select-none"
        >
          {/* Drag Handle Pill (centered visually on mobile) */}
          <div className="sm:hidden absolute left-1/2 -translate-x-1/2 top-1.5 w-11 h-1 rounded-full bg-white/25" />

          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1 pt-1.5 sm:pt-0">
            {isDirectOrderOpen && (
              <button
                type="button"
                onClick={() => {
                  if (directPreviewOpen) {
                    setDirectPreviewOpen(false);
                  } else {
                    setIsDirectOrderOpen(false);
                  }
                }}
                aria-label="Kembali"
                className="p-1.5 -ml-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}

            {isDirectOrderOpen ? (
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#38BDF8] truncate">
                  {renderedProduct.category}
                </p>
                <h2
                  id="product-modal-title"
                  className="text-sm font-semibold text-slate-100 truncate"
                >
                  {directPreviewOpen
                    ? 'Pratinjau Pesan Langsung WhatsApp'
                    : 'Pesan Langsung ke WhatsApp'}
                </h2>
              </div>
            ) : (
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#38BDF8]/12 border border-[#38BDF8]/30 text-[10px] sm:text-[11px] font-semibold text-[#38BDF8]">
                    {renderedProduct.category}
                  </span>
                  {isReady && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-[10px] sm:text-[11px] font-semibold text-emerald-300">
                      <PackageCheck className="w-3 h-3" />
                      <span>Ready Stock</span>
                    </span>
                  )}
                  {isPreOrder && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/30 text-[10px] sm:text-[11px] font-semibold text-amber-300">
                      <Clock className="w-3 h-3" />
                      <span>Pre-Order</span>
                    </span>
                  )}
                  {isOut && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 border border-white/10 text-[10px] sm:text-[11px] font-semibold text-slate-400">
                      <PackageX className="w-3 h-3" />
                      <span>Stok Habis</span>
                    </span>
                  )}
                </div>

                <h2
                  id="product-modal-title"
                  className="font-display text-base sm:text-xl font-semibold text-slate-50 leading-snug line-clamp-2"
                >
                  {renderedProduct.name}
                </h2>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleRequestClose()}
            aria-label="Tutup detail produk"
            className="w-10 h-10 sm:w-11 sm:h-11 -mr-1.5 mt-0.5 sm:mt-0 rounded-full bg-[#161E2E] hover:bg-[#1F2A40] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors shrink-0 touch-manipulation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Sheet Content */}
        <div
          ref={scrollContainerRef}
          onTouchStart={(e) => handleSheetTouchStart(e, false)}
          onTouchMove={handleSheetTouchMove}
          onTouchEnd={handleSheetTouchEnd}
          onTouchCancel={handleSheetTouchEnd}
          className={`flex-1 overscroll-y-contain ${
            isDraggingSheet ? 'overflow-hidden' : 'overflow-y-auto'
          }`}
        >
          {isDirectOrderOpen ? (
            <div className="px-4 pt-4 pb-6 sm:px-6 sm:pt-6 sm:pb-6 space-y-5">
              {/* Ringkasan Produk & Varian yang Dipesan Langsung */}
              <div className="p-3.5 rounded-xl bg-[#0B0E14] border border-white/10 flex items-center gap-3.5">
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#121722] border border-white/10 shrink-0">
                  <ResilientImage
                    src={
                      selectedVariant?.image_url?.trim() ||
                      renderedProduct.images[0] ||
                      galleryImages[0] ||
                      ''
                    }
                    alt={renderedProduct.name}
                    fallbackLabel={renderedProduct.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-slate-100 truncate">
                    {renderedProduct.name}
                  </h3>
                  {selectedVariantText && (
                    <p className="text-xs text-[#38BDF8] font-medium mt-0.5 truncate">
                      Varian: {selectedVariantText}
                    </p>
                  )}
                  <p className="text-xs text-[#EAB308] font-bold tabular-nums mt-0.5">
                    {quantity} pcs &times; {formatRupiah(activeUnitPrice)} ={' '}
                    {renderedProduct.pricingType === 'starting_from' && !selectedVariant
                      ? 'Mulai '
                      : ''}
                    {formatRupiah(estimatedLineTotal)}
                  </p>
                </div>
              </div>

              {directPreviewOpen ? (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-[#121722] border border-[#38BDF8]/30">
                    <p className="text-xs font-medium text-[#38BDF8] mb-0.5">
                      Nomor WhatsApp Tujuan
                    </p>
                    <p className="text-sm font-semibold text-slate-100 tabular-nums">
                      +{settings.whatsappNumber} ({settings.storeName})
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-300">
                        Format Pesan Siap Kirim
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyDirectMessage}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] hover:text-sky-300 transition-colors"
                      >
                        {directCopied ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{directCopied ? 'Tersalin' : 'Salin Pesan'}</span>
                      </button>
                    </div>
                    <pre className="p-4 rounded-xl bg-[#0B0E14] border border-white/[0.08] text-xs sm:text-[13px] text-slate-200 font-sans whitespace-pre-wrap leading-relaxed">
                      {directWhatsAppMessage}
                    </pre>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <a
                      href={directWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        if (directDraftId) markOrderDraftSent(directDraftId);
                      }}
                      className="w-full h-12 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#07140E] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-lg"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Buka &amp; Kirim di WhatsApp</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        if (directDraftId) markOrderDraftSent(directDraftId);
                        handleRequestClose();
                        showToast('Pesanan langsung tercatat di Riwayat Pesanan', 'success');
                      }}
                      className="w-full h-10 px-4 rounded-lg bg-[#141A26] hover:bg-[#1C2434] border border-white/[0.08] text-xs font-medium text-slate-300 transition-colors"
                    >
                      Selesai &amp; Tutup
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  id="direct-order-form"
                  onSubmit={handleProceedDirectOrder}
                  className="space-y-4"
                >
                  <div>
                    <label
                      htmlFor="direct-customer-name"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Nama Pemesan <span className="text-rose-400">*</span>
                    </label>
                    <input
                      id="direct-customer-name"
                      type="text"
                      required
                      value={directForm.customerName}
                      onChange={(e) =>
                        setDirectForm((f) => ({ ...f, customerName: e.target.value }))
                      }
                      placeholder="Masukkan nama lengkap Anda"
                      className="w-full h-11 px-3.5 rounded-lg bg-[#0B0E14] border border-white/[0.1] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]/60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="direct-customer-wa"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Nomor WhatsApp Pemesan (Opsional)
                    </label>
                    <input
                      id="direct-customer-wa"
                      type="tel"
                      inputMode="tel"
                      value={directForm.customerWhatsApp ?? ''}
                      onChange={(e) =>
                        setDirectForm((f) => ({ ...f, customerWhatsApp: e.target.value }))
                      }
                      placeholder="Contoh: 081234567890"
                      className="w-full h-11 px-3.5 rounded-lg bg-[#0B0E14] border border-white/[0.1] text-sm text-slate-100 placeholder:text-slate-500 tabular-nums focus:outline-none focus:border-[#38BDF8]/60"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-300 mb-2">
                      Pilihan Pengiriman
                    </span>
                    <div className="space-y-2">
                      {DIRECT_DELIVERY_OPTIONS.map((option) => {
                        const Icon = option.icon;
                        const isSelected = directForm.deliveryMethod === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() =>
                              setDirectForm((f) => ({ ...f, deliveryMethod: option.id }))
                            }
                            className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 transition-all ${
                              isSelected
                                ? 'bg-[#38BDF8]/10 border-[#38BDF8]/60 text-slate-50'
                                : 'bg-[#0B0E14] border-white/[0.08] text-slate-300 hover:border-white/20'
                            }`}
                          >
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'bg-[#38BDF8] text-[#0B0E14]'
                                  : 'bg-[#182030] text-slate-400'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs sm:text-sm font-semibold truncate">
                                {option.title}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate">
                                {option.subtitle}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {directForm.deliveryMethod === 'pickup' ? (
                    <div className="p-3 rounded-xl bg-[#0B0E14] border border-white/[0.07] text-xs text-slate-300">
                      <span className="block font-semibold text-[#38BDF8] mb-0.5">
                        Alamat Pengambilan Workshop:
                      </span>
                      <span>{settings.storeAddress}</span>
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="direct-delivery-address"
                        className="block text-xs font-medium text-slate-300 mb-1.5"
                      >
                        Alamat Pengiriman <span className="text-rose-400">*</span>
                      </label>
                      <textarea
                        id="direct-delivery-address"
                        rows={2}
                        required
                        value={directForm.address}
                        onChange={(e) =>
                          setDirectForm((f) => ({ ...f, address: e.target.value }))
                        }
                        placeholder="Jalan, nomor rumah, kecamatan, kota/kabupaten, kode pos"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0E14] border border-white/[0.1] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]/60 resize-none"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="direct-extra-notes"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Catatan Pembelian / Custom (Opsional)
                    </label>
                    <textarea
                      id="direct-extra-notes"
                      rows={3}
                      value={directForm.additionalNotes}
                      onChange={(e) =>
                        setDirectForm((f) => ({ ...f, additionalNotes: e.target.value }))
                      }
                      placeholder="Contoh: Karakter Topeng Klana / Panji, warna biru Mega Mendung, ukuran, atau tulisan custom..."
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0E14] border border-white/[0.1] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]/60 resize-none"
                    />
                  </div>

                  {directFormError && (
                    <p className="text-xs font-medium text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                      {directFormError}
                    </p>
                  )}
                </form>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12">
              {/* Top / Left: Side-by-Side Gallery (Full Square Main Photo Left + Vertical Thumbnails Right) */}
              <div className="md:col-span-6 bg-[#0B0E14] px-4 pt-3 pb-2.5 md:p-5 flex flex-col justify-start">
                <div className="flex items-stretch gap-2.5">
                  <div
                    onTouchStart={handleTouchStart}
                    onTouchEnd={handleTouchEnd}
                    className="flex-1 min-w-0 relative aspect-square w-full rounded-xl overflow-hidden bg-[#121722] border border-white/[0.06] select-none"
                  >
                    <div
                      style={{ transform: `translate3d(-${safeSlideIndex * 100}%, 0, 0)` }}
                      className="flex w-full h-full will-change-transform transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    >
                      {galleryImages.map((imgSrc, idx) => (
                        <div key={`${renderedProduct.id}_slide_${idx}`} className="w-full h-full shrink-0">
                          <ResilientImage
                            src={imgSrc}
                            alt={`${renderedProduct.name} — Foto ${idx + 1}`}
                            fallbackLabel={renderedProduct.name}
                            loading={idx === 0 ? 'eager' : 'lazy'}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>

                    {hasMultipleImages && (
                      <>
                        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#0B0E14]/90 border border-white/10 text-[11px] font-semibold text-slate-100 tabular-nums">
                          {safeSlideIndex + 1} / {totalSlides}
                        </div>

                        <button
                          type="button"
                          onClick={handlePrevSlide}
                          aria-label="Foto sebelumnya"
                          className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#0B0E14]/75 hover:bg-[#0B0E14] border border-white/15 text-slate-100 hover:text-[#38BDF8] flex items-center justify-center transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                        </button>

                        <button
                          type="button"
                          onClick={handleNextSlide}
                          aria-label="Foto berikutnya"
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#0B0E14]/75 hover:bg-[#0B0E14] border border-white/15 text-slate-100 hover:text-[#38BDF8] flex items-center justify-center transition-colors"
                        >
                          <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                        </button>

                        <div className="absolute bottom-2.5 inset-x-0 flex items-center justify-center gap-1.5 pointer-events-none">
                          {galleryImages.map((_, idx) => (
                            <button
                              key={`dot_${idx}`}
                              type="button"
                              onClick={() => setActiveSlide(idx)}
                              aria-label={`Lihat foto ${idx + 1}`}
                              className={`pointer-events-auto h-1.5 rounded-full transition-all ${
                                idx === safeSlideIndex
                                  ? 'w-4 bg-[#D4AF37]'
                                  : 'w-1.5 bg-white/40 hover:bg-white/70'
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  {hasMultipleImages && (
                    <div className="relative w-14 sm:w-16 shrink-0">
                      <div
                        data-inner-scroll="true"
                        className="absolute inset-0 flex flex-col gap-2 overflow-y-auto max-h-full p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                      >
                        {galleryImages.map((imgSrc, idx) => {
                          const isActive = idx === safeSlideIndex;
                          return (
                            <button
                              key={`thumb_${idx}`}
                              ref={(el) => {
                                thumbnailRefs.current[idx] = el;
                              }}
                              type="button"
                              onClick={() => setActiveSlide(idx)}
                              aria-label={`Pilih foto ${idx + 1} dari ${totalSlides}`}
                              aria-current={isActive ? 'true' : undefined}
                              className={`shrink-0 relative w-full aspect-square rounded-lg overflow-hidden bg-[#121722] border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                                isActive
                                  ? 'border-amber-400 ring-2 ring-amber-400 opacity-100'
                                  : 'border-white/10 opacity-65 hover:opacity-100'
                              }`}
                            >
                              <ResilientImage
                                src={imgSrc}
                                alt={`Thumbnail ${idx + 1} ${renderedProduct.name}`}
                                fallbackLabel={`Foto ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Below Photo (Mobile) / Right Column (Desktop): Compact Price + Status Meta, Variants, Description & Quantity */}
              <div className="md:col-span-6 px-4 pt-2 pb-5 md:px-6 md:pt-5 md:pb-6 space-y-3.5">
                {/* Compact Price & Status Information Row */}
                {(() => {
                  const detailRating = Number.isFinite(renderedProduct.rating)
                    ? Math.min(5, Math.max(1, renderedProduct.rating))
                    : 5.0;
                  const detailReviews = Math.max(
                    0,
                    Math.round(Number(renderedProduct.reviewCount) || 0)
                  );
                  const detailSold = Math.max(
                    0,
                    Math.round(Number(renderedProduct.soldCount) || 0)
                  );
                  const detailViews = Math.max(
                    0,
                    Math.round(Number(renderedProduct.viewCount) || 0)
                  );

                  return (
                    <div className="p-3 rounded-xl bg-[#0B0E14]/90 border border-white/[0.08] space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 flex-wrap">
                        <p className="text-lg sm:text-xl font-bold text-[#EAB308] tabular-nums leading-tight">
                          {hasNumericPrice
                            ? selectedVariant
                              ? formatRupiah(activeUnitPrice)
                              : formatProductPrice(activeUnitPrice, renderedProduct.pricingType)
                            : 'Hubungi Admin / Custom'}
                        </p>
                        {selectedVariantText && (
                          <span className="text-[11px] font-medium text-[#38BDF8] truncate max-w-full">
                            {selectedVariantText}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-slate-300 tabular-nums leading-snug">
                        {isReady && (
                          <span
                            className={
                              isSelectedVariantOut
                                ? 'text-rose-300 font-semibold'
                                : 'text-slate-200 font-medium'
                            }
                          >
                            {isSelectedVariantOut
                              ? 'Stok varian ini habis'
                              : `Sisa stok: ${activeStock} pcs`}
                          </span>
                        )}
                        {isPreOrder && (
                          <span className="text-amber-200/90 font-medium">
                            PO {renderedProduct.estimatedDays} hari &bull; Min. {minQty} pcs
                          </span>
                        )}
                        {isOut && (
                          <span className="text-slate-400">Sementara belum tersedia</span>
                        )}

                        <span aria-hidden="true" className="text-slate-600">
                          &bull;
                        </span>

                        <span className="inline-flex items-center gap-1">
                          <Star className="w-3 h-3 text-[#EAB308] fill-[#EAB308] shrink-0" />
                          <span className="font-semibold text-white">
                            {detailRating.toFixed(1)}
                          </span>
                          <span className="text-slate-400">({detailReviews} ulasan)</span>
                        </span>

                        <span aria-hidden="true" className="text-slate-600">
                          &bull;
                        </span>

                        <span className="text-slate-300">{detailSold} terjual</span>

                        <span aria-hidden="true" className="text-slate-600">
                          &bull;
                        </span>

                        <span className="inline-flex items-center gap-1 text-sky-300/90">
                          <Eye className="w-3 h-3 shrink-0" />
                          <span>{detailViews.toLocaleString('id-ID')} kali dilihat</span>
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* Variant Selection Horizontal Peek Slider (directly below status bar for immediate mobile visibility) */}
                {hasVariants && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-slate-200 truncate">
                        Pilih Varian (Model &amp; Warna / Ukuran)
                      </h3>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {variants.length} pilihan
                        </span>
                        {variants.length > 1 && (
                          <div className="inline-flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              onClick={() => handleScrollVariantStrip('left')}
                              aria-label="Geser varian ke kiri"
                              className="w-6 h-6 rounded-md bg-[#161E2E] hover:bg-[#1F2A40] border border-white/10 text-slate-300 hover:text-[#38BDF8] flex items-center justify-center transition-colors"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleScrollVariantStrip('right')}
                              aria-label="Geser varian ke kanan"
                              className="w-6 h-6 rounded-md bg-[#161E2E] hover:bg-[#1F2A40] border border-white/10 text-slate-300 hover:text-[#38BDF8] flex items-center justify-center transition-colors"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div
                      ref={variantStripRef}
                      data-horizontal-scroll="true"
                      className="flex items-stretch gap-2.5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1.5 -mx-4 px-4 md:-mx-6 md:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                      {variants.map((variant) => {
                        const isSelected = selectedVariant?.id === variant.id;
                        const isVarOut = isReady && variant.stock <= 0;
                        const label = formatVariantLabel(variant) || 'Varian';
                        const varImg = variant.image_url?.trim();

                        return (
                          <button
                            key={variant.id}
                            type="button"
                            onClick={(e) => handleSelectVariant(variant.id, e.currentTarget)}
                            aria-pressed={isSelected}
                            className={`shrink-0 snap-start min-w-[44%] sm:min-w-[32%] max-w-[210px] px-2.5 py-2 rounded-xl border text-left transition-all touch-manipulation flex items-center gap-2.5 ${
                              isSelected
                                ? isVarOut
                                  ? 'bg-rose-500/15 border-rose-400/60 text-rose-100 ring-1 ring-rose-400/35'
                                  : 'bg-[#38BDF8]/15 border-[#38BDF8] text-white ring-1 ring-[#38BDF8]/40'
                                : isVarOut
                                ? 'bg-[#0B0E14]/60 border-white/[0.07] text-slate-500 hover:border-white/20'
                                : 'bg-[#0B0E14] border-white/10 text-slate-200 hover:border-white/25 hover:bg-[#141B29]'
                            }`}
                          >
                            {varImg && (
                              <span className="w-8 h-8 rounded-md overflow-hidden border border-white/15 shrink-0 bg-[#121722]">
                                <ResilientImage
                                  src={varImg}
                                  alt={label}
                                  fallbackLabel={label}
                                  className="w-full h-full object-cover"
                                />
                              </span>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`text-xs font-semibold truncate ${
                                    isVarOut ? 'line-through opacity-75' : ''
                                  }`}
                                >
                                  {label}
                                </span>
                                {isVarOut && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/35 text-[9px] font-semibold text-rose-300 shrink-0">
                                    Habis
                                  </span>
                                )}
                              </div>

                              <div className="mt-0.5 flex items-center gap-1.5 text-[10px] tabular-nums whitespace-nowrap">
                                {(hasVariedVariantPrices || variant.price > 0) && (
                                  <span
                                    className={
                                      isSelected ? 'text-[#EAB308] font-semibold' : 'text-slate-300'
                                    }
                                  >
                                    {formatRupiah(variant.price)}
                                  </span>
                                )}
                                {isReady && !isVarOut && (
                                  <>
                                    {(hasVariedVariantPrices || variant.price > 0) && (
                                      <span aria-hidden="true" className="text-slate-600">
                                        &middot;
                                      </span>
                                    )}
                                    <span className="text-slate-400">Stok: {variant.stock}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="border-t border-white/[0.08] pt-3.5">
                  <h3 className="text-xs font-semibold text-slate-200 mb-1.5">
                    Spesifikasi Bahan &amp; Deskripsi
                  </h3>
                  <p className="text-sm text-slate-300/90 leading-relaxed whitespace-pre-line">
                    {renderedProduct.description ||
                      'Produk kriya khas Mega Mendung & Topeng Cirebon dikerjakan teliti oleh pengrajin Kirana Art.'}
                  </p>
                </div>

                {!isOut ? (
                  <div className="pt-0.5">
                    {/* Quantity Stepper */}
                    <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#0B0E14]/75 border border-white/[0.08]">
                      <div>
                        <span className="block text-xs font-medium text-slate-200">
                          Jumlah Pesanan
                        </span>
                        <span className="block text-[11px] text-slate-400 tabular-nums">
                          {isPreOrder
                            ? `Minimal order ${minQty} pcs`
                            : isSelectedVariantOut
                            ? 'Varian terpilih habis'
                            : `Tersedia ${activeStock} pcs`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleDecrease}
                          disabled={quantity <= minQty || isSelectedVariantOut}
                          aria-label="Kurangi jumlah"
                          className="w-10 h-10 rounded-lg bg-[#161C2A] hover:bg-[#1E2638] disabled:opacity-40 disabled:pointer-events-none border border-white/[0.08] text-slate-100 flex items-center justify-center transition-colors"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          min={minQty}
                          max={isReady ? maxQty : undefined}
                          disabled={isSelectedVariantOut}
                          value={quantity}
                          onChange={(e) => {
                            const parsed = parseInt(e.target.value, 10);
                            if (Number.isNaN(parsed)) return;
                            setQuantity(Math.min(maxQty, Math.max(minQty, parsed)));
                          }}
                          aria-label="Jumlah pesanan"
                          className="w-14 h-10 text-center rounded-lg bg-[#121722] border border-white/[0.08] text-sm font-semibold text-slate-100 tabular-nums focus:outline-none focus:border-[#38BDF8] disabled:opacity-40"
                        />
                        <button
                          type="button"
                          onClick={handleIncrease}
                          disabled={isSelectedVariantOut || (isReady && quantity >= maxQty)}
                          aria-label="Tambah jumlah"
                          className="w-10 h-10 rounded-lg bg-[#161C2A] hover:bg-[#1E2638] disabled:opacity-40 disabled:pointer-events-none border border-white/[0.08] text-slate-100 flex items-center justify-center transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#0B0E14]/75 border border-white/[0.08] text-sm text-slate-400">
                    Produk ini sedang habis. Anda tetap dapat memesan karya serupa melalui halaman
                    Order Custom atau menghubungi admin workshop kami.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom Action Bar inside Sheet */}
        {!isOut && (!isDirectOrderOpen || !directPreviewOpen) && (
          <div className="shrink-0 border-t border-white/10 bg-[#0D131F] px-4 sm:px-5 pt-3.5 pb-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-5">
            {isDirectOrderOpen ? (
              <button
                type="submit"
                form="direct-order-form"
                className="w-full py-3.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Lanjut ke Pratinjau WhatsApp</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 items-stretch">
                <button
                  type="button"
                  disabled={isPurchaseBlocked}
                  onClick={handleAddToCart}
                  className="w-full min-h-[52px] py-2.5 px-2 sm:px-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:bg-slate-800 disabled:text-slate-400 disabled:cursor-not-allowed text-[#0B0E14] flex items-center justify-center gap-1.5 whitespace-nowrap text-xs sm:text-sm font-semibold transition-colors touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>{isSelectedVariantOut ? 'Varian Habis' : 'Tambah ke Keranjang'}</span>
                </button>

                <button
                  type="button"
                  disabled={isPurchaseBlocked}
                  onClick={handleOpenDirectOrder}
                  className="w-full min-h-[52px] py-2.5 px-2 sm:px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 disabled:opacity-45 disabled:cursor-not-allowed border border-emerald-500/40 text-emerald-300 flex items-center justify-center gap-1.5 whitespace-nowrap text-xs sm:text-sm font-semibold transition-colors touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Pesan Langsung</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

ProductDetailModal.displayName = 'ProductDetailModal';
