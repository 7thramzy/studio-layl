import { useEffect, useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listTracks, listTestimonials, listHeroSlides, submitOrder, incrementTrackPlay, refreshTrackAudio, listShowcaseItems } from "@/lib/studio.functions";
import type { PublicTrack, PublicCategory, PublicHeroSlide } from "@/lib/studio.server";
import { getActiveTrackPrice, getTrackDiscountPercent } from "@/lib/pricing";
import { listCategories } from "@/lib/studio.functions";
import {
  AudioLines,
  Search,
  Sun,
  Moon,
  Heart,
  Play,
  Pause,
  Sparkles,
  Menu,
  X,
  ArrowUpLeft,
  Music2,
  MessageCircle,
  Clock3,
  CheckCircle2,
  SkipBack,
  SkipForward,
  Share2,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Instagram,
  Mail,
  Phone,
  Youtube,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  ArrowUp,
  SlidersHorizontal,
  Check,
  LoaderCircle,
} from "lucide-react";
type Track = PublicTrack;
type CartLine = { trackId: string; quantity: number };
type CurrencyCode = "SAR";

const CURRENCIES: Record<CurrencyCode, { label: string; symbol: string; rate: number; digits: number }> = {
  SAR: { label: "ر.س", symbol: "ر.س", rate: 1, digits: 0 },
};

type LaylSelectOption = { value: string; label: string };

function LaylSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "تحديد...",
  ariaLabel,
  variant = "default",
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: LaylSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  variant?: "currency" | "default";
}) {
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  const selected = options.find((opt) => opt.value === value);

  const toggleOpen = () => {
    if (!open && wrapRef.current) {
      const rect = wrapRef.current.getBoundingClientRect();
      setDropUp(window.innerHeight - rect.bottom < 220 && rect.top > 220);
    }
    setOpen((prev) => !prev);
  };

  return (
    <div
      ref={wrapRef}
      className={`layl-select ${variant === "currency" ? "is-currency" : ""} ${open ? "open" : ""} ${dropUp ? "drop-up" : ""}`}
    >
      <button
        id={id}
        type="button"
        className="layl-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={toggleOpen}
      >
        <span>{selected?.label ?? placeholder}</span>
        <ChevronDown size={14} className="layl-select-chevron" />
      </button>
      {open && (
        <div className="layl-select-menu" role="listbox" aria-label={ariaLabel}>
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={`${opt.value}-${opt.label}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={isSelected ? "layl-select-opt active" : "layl-select-opt"}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <span>{opt.label}</span>
                {isSelected && <Check size={14} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function formatMoney(amountSAR: number, currency: CurrencyCode): string {
  const cfg = CURRENCIES[currency] ?? CURRENCIES.SAR;
  const converted = amountSAR * cfg.rate;
  const formatted = cfg.digits === 0
    ? Math.round(converted).toLocaleString("en-US")
    : converted.toLocaleString("en-US", { minimumFractionDigits: cfg.digits, maximumFractionDigits: cfg.digits });
  return `${formatted} ${cfg.symbol}`;
}

function TrackPrice({
  track,
  currency = "SAR",
  compact = false,
}: {
  track: Pick<Track, "priceSAR" | "discountPriceSAR">;
  currency?: CurrencyCode;
  compact?: boolean;
}) {
  const activePrice = getActiveTrackPrice(track.priceSAR, track.discountPriceSAR);
  const discountPercent = getTrackDiscountPercent(track.priceSAR, track.discountPriceSAR);
  return (
    <div className={compact ? "track-price-line compact" : "track-price-line"}>
      {activePrice === null ? (
        <strong className="track-price-current">متاحة للاستفسار</strong>
      ) : (
        <>
          <strong className="track-price-current">{formatMoney(activePrice, currency)}</strong>
          {discountPercent > 0 && track.priceSAR !== null && (
            <>
              <s className="track-price-old">{formatMoney(track.priceSAR, currency)}</s>
              <span className="discount-pill">خصم {discountPercent}%</span>
            </>
          )}
          {currency !== "SAR" && (
            <small className="currency-hint">تقريبي ({activePrice.toLocaleString("en-US")} ر.س)</small>
          )}
        </>
      )}
    </div>
  );
}

const HERO_BANNERS = [
  "/banners/hero-luxury-studio.webp",
  "/banners/hero-celebration-hall.webp",
  "/banners/hero-floral-aisle.webp",
  "/banners/hero-sheilat-gold.webp",
  "/banners/hero-poetry-quill.webp",
  "/banners/hero-gift-mic.webp",
];

const FALLBACK_COVERS = [
  "/covers/khadhak-ya-hath-qalbah.webp",
  "/covers/aldar-althameen.webp",
  "/covers/badr-altamam.webp",
  "/covers/aqbalat-bilhoun.webp",
  "/covers/ya-hathi-maak.webp",
  "/covers/mzoon-alteeb.webp",
  "/covers/mahrouz-bilrahman.webp",
];

function getFallbackTrackCover(track: Pick<Track, "title" | "artist" | "category">, index = 0): string {
  const haystack = `${track.title} ${track.artist}`;
  if (/خذاك|حظ قلب/.test(haystack)) return FALLBACK_COVERS[0]!;
  if (/الدر الثمين|الجسمي/.test(haystack)) return FALLBACK_COVERS[1]!;
  if (/بدر التمام|ديانا/.test(haystack)) return FALLBACK_COVERS[2]!;
  if (/أقبلت|بالهون/.test(haystack)) return FALLBACK_COVERS[3]!;
  if (/يا حظي|معاك/.test(haystack)) return FALLBACK_COVERS[4]!;
  if (/مزون/.test(haystack)) return FALLBACK_COVERS[5]!;
  if (/محروز/.test(haystack)) return FALLBACK_COVERS[6]!;
  return FALLBACK_COVERS[index % FALLBACK_COVERS.length]!;
}

type WorkTypeOption = "زفة" | "زفة كورال" | "زفة موسيقية" | "زفة بدون موسيقى" | "معزوفة ناي وعود" | "شيلة" | "إهداء صوتي" | "موسيقى خاصة";

const FEATURED_ARTISTS: { name: string; image?: string }[] = [
  { name: "عبدالمجيد عبدالله", image: "/covers/khadhak-ya-hath-qalbah.webp" },
  { name: "حسين الجسمي", image: "/covers/aldar-althameen.webp" },
  { name: "ديانا كرزون", image: "/covers/badr-altamam.webp" },
  { name: "محمد عبده" },
  { name: "راشد الماجد" },
  { name: "ماجد المهندس" },
  { name: "إسماعيل مبارك" },
  { name: "غناء المجموعة", image: "/covers/mzoon-alteeb.webp" },
];

const SUB_OCCASIONS: { title: string; searchTerm: string; image: string }[] = [
  { title: "زفات طلة", searchTerm: "طلة", image: "/covers/aqbalat-bilhoun.webp" },
  { title: "زفات مسار", searchTerm: "مسار", image: "/covers/khadhak-ya-hath-qalbah.webp" },
  { title: "زفات كوشة", searchTerm: "كوشة", image: "/covers/ya-hathi-maak.webp" },
  { title: "زفات عريس", searchTerm: "عريس", image: "/covers/aldar-althameen.webp" },
  { title: "زفات وداعية", searchTerm: "وداع", image: "/covers/badr-altamam.webp" },
  { title: "زفات ملكة", searchTerm: "ملكة", image: "/covers/mzoon-alteeb.webp" },
  { title: "زفات بدون موسيقى", searchTerm: "بدون موسيقى", image: "/covers/mahrouz-bilrahman.webp" },
  { title: "شيلات أفراح", searchTerm: "شيلة", image: "/banners/hero-sheilat-gold.webp" },
  { title: "معزوفات خاصة", searchTerm: "معزوف", image: "/banners/hero-poetry-quill.webp" },
];

const DEMO_CATEGORIES: PublicCategory[] = [
  { id: "demo-cat-1", name: "زفات عرايس", slug: "bridal-zaffat", subtitle: "طلة • مسار • كوشة", coverImageUrl: "/covers/aqbalat-bilhoun.webp", sortOrder: 10 },
  { id: "demo-cat-2", name: "زفات ملكة", slug: "engagement-zaffat", subtitle: "إطلالات ملكية فاخرة", coverImageUrl: "/covers/mzoon-alteeb.webp", sortOrder: 20 },
  { id: "demo-cat-3", name: "شيلات", slug: "sheilat", subtitle: "زواج • تخرج • مناسبات", coverImageUrl: "/banners/hero-sheilat-gold.webp", sortOrder: 30 },
  { id: "demo-cat-4", name: "زفات تخرج", slug: "graduation", subtitle: "أفراح التخرج والإنجاز", coverImageUrl: "/covers/aldar-althameen.webp", sortOrder: 40 },
  { id: "demo-cat-5", name: "معزوفات", slug: "instrumentals", subtitle: "ناي • عود • موسيقى", coverImageUrl: "/banners/hero-poetry-quill.webp", sortOrder: 50 },
];

const DEMO_TRACKS: Track[] = [
  {
    id: "demo-track-1",
    title: "زفة خذاك يا حظ قلبه",
    category: "زفات عرايس",
    categoryId: "demo-cat-1",
    publicationStatus: "published",
    duration: "04:15",
    description: "أداء: عبدالمجيد عبدالله · طلة - مسار",
    featured: true,
    sortOrder: 10,
    audioUrl: null,
    hasAudioPreview: false,
    artist: "عبدالمجيد عبدالله",
    versions: ["full", "daf", "fx"],
    youtubeUrl: "https://www.youtube.com/@studio-layl",
    lyrics: "",
    plays: 1420,
    priceSAR: 1490,
    discountPriceSAR: 990,
    coverImageUrl: "/covers/khadhak-ya-hath-qalbah.webp",
  },
  {
    id: "demo-track-2",
    title: "زفة الدر الثمين",
    category: "زفات عرايس",
    categoryId: "demo-cat-1",
    publicationStatus: "published",
    duration: "03:50",
    description: "أداء: حسين الجسمي · فخامة ملكية",
    featured: true,
    sortOrder: 20,
    audioUrl: null,
    hasAudioPreview: false,
    artist: "حسين الجسمي",
    versions: ["full", "daf", "pure"],
    youtubeUrl: "https://www.youtube.com/@studio-layl",
    lyrics: "",
    plays: 980,
    priceSAR: 1650,
    discountPriceSAR: 1150,
    coverImageUrl: "/covers/aldar-althameen.webp",
  },
  {
    id: "demo-track-3",
    title: "زفة بدر التمام",
    category: "زفات ملكة",
    categoryId: "demo-cat-2",
    publicationStatus: "published",
    duration: "04:05",
    description: "أداء: ديانا كرزون · دخلة هادئة",
    featured: true,
    sortOrder: 30,
    audioUrl: null,
    hasAudioPreview: false,
    artist: "ديانا كرزون",
    versions: ["full", "fx"],
    youtubeUrl: "https://www.youtube.com/@studio-layl",
    lyrics: "",
    plays: 860,
    priceSAR: 1290,
    discountPriceSAR: null,
    coverImageUrl: "/covers/badr-altamam.webp",
  },
  {
    id: "demo-track-4",
    title: "زفة أقبلت بالهون تمشي",
    category: "زفات عرايس",
    categoryId: "demo-cat-1",
    publicationStatus: "published",
    duration: "04:30",
    description: "أداء: عبدالمجيد عبدالله · مسار وكوشة",
    featured: true,
    sortOrder: 40,
    audioUrl: null,
    hasAudioPreview: false,
    artist: "عبدالمجيد عبدالله",
    versions: ["full", "daf", "fx"],
    youtubeUrl: "https://www.youtube.com/@studio-layl",
    lyrics: "",
    plays: 1120,
    priceSAR: 1550,
    discountPriceSAR: 1090,
    coverImageUrl: "/covers/aqbalat-bilhoun.webp",
  },
  {
    id: "demo-track-5",
    title: "زفة يا حظي معاك",
    category: "زفات ملكة",
    categoryId: "demo-cat-2",
    publicationStatus: "published",
    duration: "03:45",
    description: "أداء: عبدالمجيد عبدالله · كوشة",
    featured: false,
    sortOrder: 50,
    audioUrl: null,
    hasAudioPreview: false,
    artist: "عبدالمجيد عبدالله",
    versions: ["full", "daf"],
    youtubeUrl: null,
    lyrics: "",
    plays: 640,
    priceSAR: 1190,
    discountPriceSAR: 890,
    coverImageUrl: "/covers/ya-hathi-maak.webp",
  },
  {
    id: "demo-track-6",
    title: "زفة مزون الطيب (بدون موسيقى)",
    category: "زفات عرايس",
    categoryId: "demo-cat-1",
    publicationStatus: "published",
    duration: "04:10",
    description: "أداء: غناء المجموعة · دف ومؤثرات",
    featured: true,
    sortOrder: 60,
    audioUrl: null,
    hasAudioPreview: false,
    artist: "غناء المجموعة",
    versions: ["daf", "fx", "pure"],
    youtubeUrl: null,
    lyrics: "",
    plays: 910,
    priceSAR: 1350,
    discountPriceSAR: 950,
    coverImageUrl: "/covers/mzoon-alteeb.webp",
  },
  {
    id: "demo-track-7",
    title: "زفة محروز بالرحمن (بدون موسيقى)",
    category: "زفات عرايس",
    categoryId: "demo-cat-1",
    publicationStatus: "published",
    duration: "03:55",
    description: "أداء: غناء المجموعة · صافي بدون موسيقى",
    featured: false,
    sortOrder: 70,
    audioUrl: null,
    hasAudioPreview: false,
    artist: "غناء المجموعة",
    versions: ["fx", "pure"],
    youtubeUrl: null,
    lyrics: "",
    plays: 730,
    priceSAR: 1100,
    discountPriceSAR: null,
    coverImageUrl: "/covers/mahrouz-bilrahman.webp",
  },
  {
    id: "demo-track-8",
    title: "شيلة فخر الأمسيات (تنفيذ بالأسماء)",
    category: "شيلات",
    categoryId: "demo-cat-3",
    publicationStatus: "published",
    duration: "03:35",
    description: "شيلة حماسية للزواج والتخرج",
    featured: true,
    sortOrder: 80,
    audioUrl: null,
    hasAudioPreview: false,
    artist: "إسماعيل مبارك",
    versions: ["full", "daf", "fx"],
    youtubeUrl: null,
    lyrics: "",
    plays: 540,
    priceSAR: 950,
    discountPriceSAR: 690,
    coverImageUrl: "/banners/hero-sheilat-gold.webp",
  },
];

const CUSTOM_SERVICE_LINKS: { label: string; workType: WorkTypeOption; addon?: string }[] = [
  { label: "زفة باسم العروسين", workType: "زفة" },
  { label: "شيلة خاصة بالأسماء", workType: "شيلة" },
  { label: "كتابة قصيدة خاصة", workType: "زفة", addon: "كتابة قصيدة خاصة" },
  { label: "إلقاء شعري في المقدمة", workType: "زفة", addon: "إلقاء شعري في المقدمة" },
  { label: "إهداء صوتي لمناسبة", workType: "إهداء صوتي" },
  { label: "مونتاج فيديو 4K", workType: "زفة", addon: "مونتاج فيديو 4K" },
  { label: "معزوفة ناي وعود خاصة", workType: "معزوفة ناي وعود" },
];
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
type YouTubeVideoItem = { title: string; url: string; embedUrl: string; videoId: string; isVertical: boolean };
function getYouTubeEmbedUrl(rawUrl: string): string | null {
  return getYouTubeVideos(rawUrl)[0]?.embedUrl ?? null;
}
function getYouTubeVideos(rawValue: string | null | undefined): YouTubeVideoItem[] {
  if (!rawValue) return [];
  return rawValue.split(/[\n\r]+/).map((line, index) => {
    const parts = line.split("|");
    const url = (parts.length > 1 ? parts.slice(1).join("|") : parts[0] ?? "").trim();
    const title = (parts.length > 1 ? (parts[0] ?? "") : "").trim() || ["النسخة الأصلية", "بدون موسيقى", "نسخة إضافية"][index] || `نسخة ${index + 1}`;
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.replace(/^www\./, "").replace(/^m\./, "");
      if (!["youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)) return null;
      let videoId = "";
      if (host === "youtu.be") videoId = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
      else if (parsed.pathname === "/watch") videoId = parsed.searchParams.get("v") ?? "";
      else videoId = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})(?:\/|$)/)?.[1] ?? "";
      if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
      return { title, url, videoId, isVertical: parsed.pathname.startsWith("/shorts/") || /عمودي|vertical/i.test(title), embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1` };
    } catch { return null; }
  }).filter((item): item is YouTubeVideoItem => Boolean(item));
}
const waNum = (p: string) => {
  const d = p.replace(/\D/g, "");
  return d.startsWith("0") ? "966" + d.slice(1) : d;
};

const VL: Record<string, string> = {
  fx: "بدون موسيقى",
  daf: "إيقاع ودف",
  full: "موسيقى كاملة",
  pure: "صافي",
};
const ADDS = ["كتابة قصيدة خاصة", "إلقاء شعري في المقدمة", "مونتاج فيديو 4K", "تسليم مستعجل VIP"];
const MOODS = ["الكل", "هادئ", "حماسي", "فخم", "ترحيبي", "عاطفي"];
const CONTACTS: [string, string, string][] = [
  ["واتساب خارج المملكة", "+966505174857", "https://wa.me/966505174857"],
  ["يوتيوب", "@studio-layl", "https://www.youtube.com/@studio-layl"],
  ["إنستغرام", "@zafat05", "https://www.instagram.com/zafat05"],
  ["تيك توك", "@lm.2500", "https://www.tiktok.com/@lm.2500"],
];
const contactIcon = (href: string) => {
  if (href.startsWith("tel:")) return <Phone size={17} />;
  if (href.startsWith("mailto:")) return <Mail size={17} />;
  if (href.includes("youtube")) return <Youtube size={17} />;
  if (href.includes("instagram")) return <Instagram size={17} />;
  if (href.includes("tiktok")) return <Music2 size={17} />;
  return <MessageCircle size={17} />;
};
const WHATSAPP_NUMBER = "966505174857";
const moodOf = (t: Track) => {
  const text = `${t.title} ${t.description} ${t.category}`;
  if (/هادئ|هادئة|تحرس|رقيق|رقيقة|ناعم|ناعمة|بالهون|دافئة/i.test(text)) return "هادئ";
  if (/ترحيب|عرضة|فخر|حماس|شيلة/i.test(text)) return "حماسي";
  if (/فخم|فخمة|مهابة|ملكة|كوشة/i.test(text)) return "فخم";
  if (/عاطف|ذكرى|إهداء|حب/i.test(text)) return "عاطفي";
  return "ترحيبي";
};
const greeting = () => {
  const h = new Date().getHours();
  return h < 12
    ? "صباح يحمل لكم بداية جميلة"
    : h < 17
      ? "مساء يليق بتفاصيلكم"
      : "ليلتكم أجمل مع استوديو ليل الأمسيات";
};
type HeroSlideView = PublicHeroSlide & { targetCategoryName?: string };

const HERO_FALLBACK: HeroSlideView[] = [
  {
    id: "fallback-luxury",
    kicker: "زفات استوديو ليل الأمسيات",
    title: "متجرك الأول للزفات الخاصة.",
    body: "اطلب زفتك باسمك وبتفاصيلك الخاصة بكل احترافية، بموسيقى أو بدون وبجودة استوديو عالية.",
    ctaLabel: "اكتشف الزفات",
    ctaAction: "category",
    targetCategoryId: null,
    targetCategoryName: "زفات عرايس",
    imageUrl: "/banners/hero-luxury-studio.webp",
    previewTrackId: null,
    sortOrder: 10,
  },
  {
    id: "fallback-celebration",
    kicker: "تنظيم متكامل",
    title: "مناسبتك بإدارة احترافية كاملة.",
    body: "تنظيم متكامل من الفكرة حتى التنفيذ لأرقى ليالي الزفاف والملكات.",
    ctaLabel: "احجز زفتك الآن",
    ctaAction: "request",
    targetCategoryId: null,
    imageUrl: "/banners/hero-celebration-hall.webp",
    previewTrackId: null,
    sortOrder: 20,
  },
  {
    id: "fallback-floral",
    kicker: "زفاتكم بدون توتر",
    title: "حنا ننفذ زفتك بكل التفاصيل.",
    body: "دخلة العروس والكوشة والمسار بتنسيق صوتي متقن يليق بأجمل لحظاتكم.",
    ctaLabel: "اطلب زفّتك الخاصة",
    ctaAction: "request",
    targetCategoryId: null,
    imageUrl: "/banners/hero-floral-aisle.webp",
    previewTrackId: null,
    sortOrder: 30,
  },
  {
    id: "fallback-sheilat",
    kicker: "شيلات استوديو ليل الأمسيات",
    title: "صمّم شيلتك بأجمل الأصوات.",
    body: "شيلات زواج، تخرج، مواليد، ترقية، وتقاعد تُنفّذ بالأسماء وبأعلى جودة.",
    ctaLabel: "استكشف الشيلات",
    ctaAction: "category",
    targetCategoryId: null,
    targetCategoryName: "شيلات",
    imageUrl: "/banners/hero-sheilat-gold.webp",
    previewTrackId: null,
    sortOrder: 40,
  },
  {
    id: "fallback-poetry",
    kicker: "سحر القصيد",
    title: "نكتب لك أجمل الأشعار وبأحلى القوافي.",
    body: "قصائد خاصة تُصاغ لأسماء العروس والعريس وتُلقى بصوت فخم في مقدمة الزفة.",
    ctaLabel: "اطلب قصيدة خاصة",
    ctaAction: "request",
    targetCategoryId: null,
    imageUrl: "/banners/hero-poetry-quill.webp",
    previewTrackId: null,
    sortOrder: 50,
  },
  {
    id: "fallback-gifts",
    kicker: "إهداءات صوتية",
    title: "أهدِ لأحبابك لحظة ما توصف.",
    body: "وخلّي هديتك توصل بإحساس يليق فيهم في كل مناسباتهم السعيدة.",
    ctaLabel: "ابدأ إهداءك الآن",
    ctaAction: "request",
    targetCategoryId: null,
    imageUrl: "/banners/hero-gift-mic.webp",
    previewTrackId: null,
    sortOrder: 60,
  },
];
function TrackCard({
  track, index, currency, isLiked, isPlaying, isLoadingPreview,
  onToggleFavorite, onPlay, onVideoPlay, onDetails, onAddToCart,
}: {
  track: Track; index: number; currency: CurrencyCode; isLiked: boolean;
  isPlaying: boolean; isLoadingPreview: boolean; onToggleFavorite: () => void;
  onPlay: () => void; onVideoPlay: () => void; onDetails: () => void; onAddToCart: () => void;
}) {
  const coverSrc = track.coverImageUrl || getFallbackTrackCover(track, index);
  const youtubeVideos = getYouTubeVideos(track.youtubeUrl);
  const youtubeEmbedUrl = youtubeVideos[0]?.embedUrl ?? null;
  const hasVideo = track.mediaType === "video" || !!youtubeEmbedUrl;
  return (
    <article className="track motion-item" id={"w-" + track.id} key={track.id}>
      <div className={hasVideo ? "cover track-video-cover" : "cover"}>
        {track.mediaType === "video" && track.videoUrl ? (
          <button type="button" className="track-video-launch" onClick={onVideoPlay} aria-label={`مشاهدة فيديو ${track.title}`}>
            <img className="track-cover-image" src={track.videoThumbnailUrl || coverSrc} alt="" loading="lazy" decoding="async" />
            <span className="track-video-launch-icon"><Play size={28} fill="currentColor" /></span>
            <span className="track-video-launch-label">مشاهدة الفيديو</span>
          </button>
        ) : youtubeEmbedUrl ? (
          <button type="button" className="track-video-launch" onClick={onVideoPlay} aria-label={`مشاهدة فيديو ${track.title}`}>
            <img className="track-cover-image" src={coverSrc} alt="" loading="lazy" decoding="async" />
            <span className="track-video-launch-icon"><Play size={28} fill="currentColor" /></span>
            <span className="track-video-launch-label">مشاهدة الفيديو</span>
          </button>
        ) : track.mediaType === "video" ? (
          <div className="track-video-unavailable" role="status"><Play size={24} /><span>الفيديو غير متاح حالياً</span></div>
        ) : <img className="track-cover-image" src={coverSrc} alt={track.title} loading="lazy" decoding="async" width={640} height={360} sizes="(max-width: 430px) 50vw, (max-width: 760px) 50vw, (max-width: 1050px) 33vw, 25vw" />}
        <span className="num">{String(index + 1).padStart(2, "0")}</span>
        <button type="button" className={isLiked ? "track-favorite-button track-favorite-overlay liked" : "track-favorite-button track-favorite-overlay"} onClick={onToggleFavorite} aria-label={isLiked ? "إزالة من المفضلة" : "إضافة إلى المفضلة"} title={isLiked ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}><Heart size={17} fill={isLiked ? "currentColor" : "none"} /></button>
        {!hasVideo && <button className={isLoadingPreview ? "play is-loading" : "play"} onClick={onPlay} disabled={isLoadingPreview} aria-label={isLoadingPreview ? "جارٍ تحميل المعاينة" : isPlaying ? "إيقاف المعاينة" : "تشغيل المعاينة"} aria-busy={isLoadingPreview}>
          {isLoadingPreview ? <LoaderCircle size={17} className="preview-spinner" /> : isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>}
      </div>
      <div className="track-info">
        {track.featured && <div className="track-card-flags"><span className="track-new-badge">جديد</span></div>}
        <div className="track-meta"><span>{track.category}</span><span><Clock3 size={12} /> {track.duration}</span></div>
        <h3>{track.title}</h3>
        <p className="track-description">{track.description || `أداء: ${track.artist}`}</p>
        <div className="track-chord-bottom"><div className="track-chord-actions">
          <div className="track-actions"><button type="button" className="details-pill" onClick={onDetails}>التفاصيل</button></div>
          <div className="track-chord-icon-row"><button type="button" className="icon-square-btn cart-add" onClick={onAddToCart} disabled={getActiveTrackPrice(track.priceSAR, track.discountPriceSAR) === null} aria-label="إضافة إلى السلة" title={getActiveTrackPrice(track.priceSAR, track.discountPriceSAR) === null ? "متاحة للاستفسار" : "إضافة إلى السلة"}><ShoppingCart size={15} /></button></div>
        </div><div className="track-chord-price"><TrackPrice track={track} currency={currency} compact /></div></div>
      </div>
    </article>
  );
}

export default function App({ initialCategory }: { initialCategory?: string } = {}) {
  const [theme, setTheme] = useState<"dark" | "light">("light");
  const themeLoaded = useRef(false);
  const fetchTracks = useServerFn(listTracks);
  const recordTrackPlay = useServerFn(incrementTrackPlay);
  const refreshAudio = useServerFn(refreshTrackAudio);
  const queryClient = useQueryClient();
  const { data: fetchedTracks = [], isLoading: loadingTracks } = useQuery({
    queryKey: ["tracks"],
    queryFn: () => fetchTracks(),
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const { data: fetchedCategories = [] } = useQuery<PublicCategory[]>({queryKey:["categories"],queryFn:()=>listCategories()});
  const { data: managedArtists = [] } = useQuery({queryKey:["showcase-artists"],queryFn:()=>listShowcaseItems({data:{kind:"artist"}}),staleTime:60_000});
  const { data: managedOccasions = [] } = useQuery({queryKey:["showcase-occasions"],queryFn:()=>listShowcaseItems({data:{kind:"occasion"}}),staleTime:60_000});

  const isDemoCatalog = !loadingTracks && fetchedTracks.length === 0;
  const tracks = useMemo(
    () => (fetchedTracks.length ? fetchedTracks : loadingTracks ? [] : DEMO_TRACKS),
    [fetchedTracks, loadingTracks],
  );
  const categories = useMemo(
    () => (fetchedCategories.length ? fetchedCategories : isDemoCatalog ? DEMO_CATEGORIES : []),
    [fetchedCategories, isDemoCatalog],
  );
  const { data: fetchedHeroSlides = [] } = useQuery<PublicHeroSlide[]>({
    queryKey: ["hero-slides"],
    queryFn: () => listHeroSlides(),
    staleTime: 5 * 60 * 1000,
  });
  const heroSlides: HeroSlideView[] = fetchedHeroSlides.length ? fetchedHeroSlides : HERO_FALLBACK;
  const [favorites, setFavorites] = useState<string[]>([]);
  const [videoFor, setVideoFor] = useState<Track | null>(null);
  const favoritesLoaded = useRef(false);
  const [category, setCategory] = useState(initialCategory ?? "الكل"),
    [search, setSearch] = useState(""),
    [artistFilter, setArtistFilter] = useState("الكل"),
    [moodFilter, setMoodFilter] = useState("الكل"),
    [sortBy, setSortBy] = useState("featured"),
    [playing, setPlaying] = useState<string | null>(null),
    [onlyFav, setOnlyFav] = useState(false),
    [onlyDiscounts, setOnlyDiscounts] = useState(false),
    [request, setRequest] = useState(false),
    [menu, setMenu] = useState(false),
    [toast, setToast] = useState(""),
    [dock, setDock] = useState<string | null>(null),
    [dockExpanded, setDockExpanded] = useState(true),
    [mode, setMode] = useState("fx"),
    [ver, setVer] = useState("all"),
    [preset, setPreset] = useState(""),
    [time, setTime] = useState(0),
    [dur, setDur] = useState(0),
    [detailsFor, setDetailsFor] = useState<Track | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const cartLoaded = useRef(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(6);
  const [quickQuery, setQuickQuery] = useState("");
  const [openDropdown, setOpenDropdown] = useState<"categories" | "request" | "artists" | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [requestWorkType, setRequestWorkType] = useState<WorkTypeOption>("زفة");
  const [requestAddon, setRequestAddon] = useState<string | undefined>(undefined);
  const [currency, setCurrency] = useState<CurrencyCode>("SAR");
  const [heroSlide, setHeroSlide] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const audio = useRef<HTMLAudioElement>(null),
    cartTriggerRef = useRef<HTMLButtonElement>(null),
    dockElementRef = useRef<HTMLDivElement>(null),
    bestSellerTrackRef = useRef<HTMLDivElement>(null),
    artistsTrackRef = useRef<HTMLDivElement>(null),
    quickSearchInputRef = useRef<HTMLInputElement>(null),
    deep = useRef(false),
    countedPlays = useRef(new Set<string>());
  const closeCartDrawer = () => setCartOpen(false);
  useEffect(() => {
    if (!themeLoaded.current) {
      themeLoaded.current = true;
      const saved = localStorage.getItem("layl-theme-v2");
      if (saved === "dark" || saved === "light") {
        document.documentElement.dataset["theme"] = saved;
        if (saved !== theme) {
          setTheme(saved);
          return;
        }
      }
    }
    document.documentElement.dataset["theme"] = theme;
    localStorage.setItem("layl-theme-v2", theme);
  }, [theme]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (quickSearchOpen) setQuickSearchOpen(false);
      else if (detailsFor) setDetailsFor(null);
      else if (request) setRequest(false);
      else if (cartOpen) closeCartDrawer();
      else if (openDropdown) setOpenDropdown(null);
      else if (menu) setMenu(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [quickSearchOpen, detailsFor, request, cartOpen, openDropdown, menu]);
  useEffect(() => {
    if (quickSearchOpen) {
      window.requestAnimationFrame(() => quickSearchInputRef.current?.focus());
    }
  }, [quickSearchOpen]);
  useEffect(() => {
    const onScrollVisibility = () => setShowScrollTop(window.scrollY > 420);
    onScrollVisibility();
    window.addEventListener("scroll", onScrollVisibility, { passive: true });
    return () => window.removeEventListener("scroll", onScrollVisibility);
  }, []);
  useEffect(() => {
    if (!favoritesLoaded.current) {
      favoritesLoaded.current = true;
      try {
        const saved = JSON.parse(localStorage.getItem("layl-favorites") || "[]");
        if (Array.isArray(saved) && saved.length) {
          setFavorites(saved);
          return;
        }
      } catch {
        /* ignore malformed localStorage */
      }
    }
    localStorage.setItem("layl-favorites", JSON.stringify(favorites));
  }, [favorites]);
  useEffect(() => {
    if (!cartLoaded.current) {
      cartLoaded.current = true;
      try {
        const saved = JSON.parse(localStorage.getItem("layl-cart") || "[]");
        const valid = Array.isArray(saved)
          ? saved.filter((item) => typeof item.trackId === "string" && Number.isInteger(item.quantity) && item.quantity > 0)
          : [];
        if (valid.length) {
          setCart(valid);
          return;
        }
      } catch {
        /* ignore malformed localStorage */
      }
    }
    localStorage.setItem("layl-cart", JSON.stringify(cart));
  }, [cart]);
  useEffect(() => {
    if (heroPaused || heroSlides.length < 2) return;
    const timer = window.setInterval(
      () => setHeroSlide((current) => (current + 1) % heroSlides.length),
      6500,
    );
    return () => window.clearInterval(timer);
  }, [heroPaused, heroSlides.length]);
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const revealItems = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const parallaxItems = Array.from(document.querySelectorAll<HTMLElement>("[data-parallax]"));
    document.documentElement.classList.add("motion-ready");
    if (!("IntersectionObserver" in window))
      revealItems.forEach((item) => item.classList.add("is-visible"));
    const observer =
      "IntersectionObserver" in window
        ? new IntersectionObserver(
            (entries) => {
              entries.forEach((entry) => {
                if (entry.isIntersecting) entry.target.classList.add("is-visible");
              });
            },
            { rootMargin: "0px 0px -10% 0px", threshold: 0.08 },
          )
        : null;
    revealItems.forEach((item) => observer?.observe(item));
    let frame = 0;
    const updateParallax = () => {
      frame = 0;
      if (reduceMotion) return;
      const midpoint = window.innerHeight / 2;
      parallaxItems.forEach((item) => {
        const rect = item.getBoundingClientRect();
        const distance = midpoint - (rect.top + rect.height / 2);
        const intensity = Number(item.dataset["parallax"] || 0.08);
        const offset = Math.max(-24, Math.min(24, distance * intensity));
        item.style.setProperty("--parallax-y", `${offset.toFixed(1)}px`);
      });
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updateParallax);
    };
    updateParallax();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer?.disconnect();
      document.documentElement.classList.remove("motion-ready");
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  const artists = useMemo(() => ["الكل", ...new Set(tracks.map((t) => t.artist))], [tracks]);
  const activeFilterCount = [category !== "الكل", ver !== "all", artistFilter !== "الكل", moodFilter !== "الكل", sortBy !== "featured", onlyFav, onlyDiscounts, Boolean(search.trim())].filter(Boolean).length;
  useEffect(() => { setVisibleCount(6); }, [category, ver, artistFilter, moodFilter, sortBy, onlyFav, onlyDiscounts, search]);

  const discountedTracks = useMemo(
    () => tracks.filter((track) => getTrackDiscountPercent(track.priceSAR, track.discountPriceSAR) > 0),
    [tracks],
  );
  const visible = useMemo(() => {
    const filtered = tracks.filter(
      (t) =>
        (category === "الكل" ||
          (category === "زفات عرايس" ? t.category === "زفات عرايس" || t.category === "زفات" : t.category === category)) &&
        (ver === "all" || t.versions.includes(ver)) &&
        (artistFilter === "الكل" || t.artist === artistFilter) &&
        (moodFilter === "الكل" || moodOf(t) === moodFilter) &&
        (!onlyFav || favorites.includes(t.id)) &&
        (!onlyDiscounts || getTrackDiscountPercent(t.priceSAR, t.discountPriceSAR) > 0) &&
        `${t.title} ${t.artist} ${t.description}`.toLowerCase().includes(search.toLowerCase()),
    );
    return [...filtered].sort((a, b) => {
      if (sortBy === "plays") return b.plays - a.plays;
      if (sortBy === "title") return a.title.localeCompare(b.title, "ar");
      if (sortBy === "newest") return b.id.localeCompare(a.id);
      return Number(b.featured) - Number(a.featured);
    });
  }, [tracks, category, onlyFav, onlyDiscounts, favorites, search, ver, artistFilter, moodFilter, sortBy]);
  const notify = (s: string) => {
    setToast(s);
    window.setTimeout(() => setToast(""), 2800);
  };
  const copy = async (v: string) => {
    try {
      await navigator.clipboard.writeText(v);
      notify("تم النسخ: " + v);
    } catch {
      notify("تعذّر النسخ، انسخه يدوياً");
    }
  };
  const addToCart = (track: Track) => {
    if (getActiveTrackPrice(track.priceSAR, track.discountPriceSAR) === null) {
      notify("لم يحدد الاستوديو سعر هذا العمل بعد.");
      return;
    }
    setCart((current) => {
      const existing = current.find((item) => item.trackId === track.id);
      if (existing) return current.map((item) => item.trackId === track.id ? { ...item, quantity: Math.min(20, item.quantity + 1) } : item);
      return [...current, { trackId: track.id, quantity: 1 }];
    });
    notify("تمت إضافة العمل إلى السلة.");
  };
  const changeCartQuantity = (trackId: string, delta: number) => {
    setCart((current) => current
      .map((item) => item.trackId === trackId ? { ...item, quantity: Math.max(0, Math.min(20, item.quantity + delta)) } : item)
      .filter((item) => item.quantity > 0));
  };
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartTracks = cart.map((item) => ({ ...item, track: tracks.find((track) => track.id === item.trackId) })).filter((item): item is CartLine & { track: Track } => !!item.track);
  const cartTotal = cartTracks.reduce((total, item) => total + (getActiveTrackPrice(item.track.priceSAR, item.track.discountPriceSAR) ?? 0) * item.quantity, 0);
  const stop = () => {
    audio.current?.pause();
    setPlaying(null);
  };
  const start = async (t: Track) => {
    stop();
    setTime(0);
    setDur(0);
    if (t.videoUrl && t.mediaType === "video") {
      setDock(null);
      setVideoFor(null);
      return;
    }
    if (!t.hasAudioPreview || !audio.current) {
      setDock(null);
      if (!t.hasAudioPreview && t.youtubeUrl) {
        const embedUrl = getYouTubeEmbedUrl(t.youtubeUrl);
        if (embedUrl) setVideoFor(t);
        else notify("هذا الرابط لا يشير إلى مقطع يوتيوب مباشر. أضف رابط فيديو محددًا لعرضه داخل الموقع.");
        return;
      }
      notify("المعاينة الصوتية غير متاحة لهذا العمل حاليًا.");
      return;
    }
    setDock(t.id);
    setPreviewLoadingId(t.id);
    try {
      const refreshed = await refreshAudio({ data: { trackId: t.id } });
      queryClient.setQueryData<Track[]>(["tracks"], (current) =>
        current?.map((item) => item.id === t.id ? { ...item, audioUrl: refreshed.audioUrl } : item),
      );
      if (!audio.current) throw new Error("Audio player unavailable");
      audio.current.src = refreshed.audioUrl;
      const savedPosition = Number(localStorage.getItem(`layl-position-${t.id}`) || 0);
      if (savedPosition > 0) audio.current.currentTime = savedPosition;
      await audio.current.play();
      setPlaying(t.id);
    } catch {
      setPlaying(null);
      notify("تعذر تشغيل المعاينة الآن. حاول مرة أخرى لاحقًا.");
    } finally {
      setPreviewLoadingId((current) => current === t.id ? null : current);
    }
  };
  const pick = (t: Track) => {
    const m = t.versions.includes(mode) ? mode : t.versions[0] || "fx";
    setMode(m);
    start(t);
  };
  const play = (t: Track) => (playing === t.id ? stop() : pick(t));
  const step = (d: number) => {
    if (!visible.length) return;
    const k = visible.findIndex((x) => x.id === dock);
    const n = visible[(k + d + visible.length) % visible.length];
    if (n) pick(n);
  };
  const cur = tracks.find((t) => t.id === dock);
  const seek = (v: number) => {
    setTime(v);
    if (cur?.audioUrl && audio.current) audio.current.currentTime = v;
  };
  useEffect(() => {
    const node = dockElementRef.current;
    const root = document.documentElement;
    if (!node || !cur) {
      root.style.setProperty("--player-dock-height", "0px");
      return;
    }
    const update = () => root.style.setProperty("--player-dock-height", `${Math.ceil(node.getBoundingClientRect().height)}px`);
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    window.addEventListener("resize", update);
    return () => { observer.disconnect(); window.removeEventListener("resize", update); root.style.setProperty("--player-dock-height", "0px"); };
  }, [cur, dockExpanded]);
  const share = (t: Track) =>
    copy(`${window.location.origin}${window.location.pathname}?work=${t.id}`);
  useEffect(() => {
    const w = new URLSearchParams(window.location.search).get("work");
    if (!w || deep.current || !tracks.some((t) => t.id === w)) return;
    deep.current = true;
    setDock(w);
    window.setTimeout(() => {
      const work = document.getElementById("w-" + w);
      if (work) window.scrollTo({ top: work.offsetTop - 80, behavior: "smooth" });
    }, 300);
  }, [tracks]);
  const order = (t?: Track, workTypeOverride: WorkTypeOption = "زفة", addonOverride?: string) => {
    setPreset(t ? t.title : "");
    setRequestWorkType(workTypeOverride);
    setRequestAddon(addonOverride);
    setRequest(true);
  };
  const scrollToLibraryWithFilter = (opts: {
    cat?: string;
    artist?: string;
    version?: string;
    query?: string;
  }) => {
    if (opts.cat !== undefined) setCategory(opts.cat);
    if (opts.artist !== undefined) setArtistFilter(opts.artist);
    if (opts.version !== undefined) setVer(opts.version);
    if (opts.query !== undefined) setSearch(opts.query);
    setOnlyFav(false);
    setOnlyDiscounts(false);
    setOpenDropdown(null);
    setMenu(false);
    window.requestAnimationFrame(() => {
      document.getElementById("library")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
  const scrollCarousel = (ref: React.RefObject<HTMLDivElement | null>, delta: number) => {
    ref.current?.scrollBy({ left: delta, behavior: "smooth" });
  };
  const artistShowcase = useMemo(() => {
    if (managedArtists.length) return managedArtists.map((artist) => ({name:artist.name,image:artist.imageUrl || undefined}));
    const byName = new Map<string, string | undefined>();
    FEATURED_ARTISTS.forEach((a) => byName.set(a.name, a.image));
    tracks.forEach((t, idx) => {
      if (!t.artist) return;
      if (!byName.has(t.artist) || !byName.get(t.artist)) byName.set(t.artist, t.coverImageUrl || getFallbackTrackCover(t, idx));
    });
    return Array.from(byName.entries()).map(([name, image]) => ({ name, image }));
  }, [tracks, managedArtists]);
  const quickSearchMatches = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    const list = q
      ? tracks.filter((t) => `${t.title} ${t.artist} ${t.category} ${t.description}`.toLowerCase().includes(q))
      : [...tracks].sort((a, b) => Number(b.featured) - Number(a.featured) || b.plays - a.plays);
    return list.slice(0, 6);
  }, [tracks, quickQuery]);
  const activeHeroIndex = Math.min(heroSlide, heroSlides.length - 1);
  const activeHeroSlide = heroSlides[activeHeroIndex] ?? {
    id: "fallback-luxury",
    kicker: "زفات استوديو ليل الأمسيات",
    title: "متجرك الأول للزفات الخاصة.",
    body: "اطلب زفتك باسمك وبتفاصيلك الخاصة بكل احترافية، بموسيقى أو بدون وبجودة استوديو عالية.",
    ctaLabel: "اكتشف الزفات",
    ctaAction: "category" as const,
    targetCategoryId: null,
    targetCategoryName: "زفات عرايس",
    imageUrl: "/banners/hero-luxury-studio.webp",
    previewTrackId: null,
    sortOrder: 10,
  };
  const activeHeroCategory =
    categories.find((item) => item.id === activeHeroSlide.targetCategoryId) ??
    categories.find((item) => item.name === activeHeroSlide.targetCategoryName);
  const activeHeroTrack =
    tracks.find((item) => item.id === activeHeroSlide.previewTrackId) ??
    (activeHeroCategory ? tracks.find((item) => item.category === activeHeroCategory.name) : undefined) ??
    tracks.find((item) => item.featured);
  const spotlightTrack =
    tracks.find((item) => item.hasAudioPreview && item.featured) ??
    tracks.find((item) => item.hasAudioPreview) ??
    activeHeroTrack ??
    tracks[0];
  const heroImage =
    activeHeroSlide.imageUrl ||
    (HERO_BANNERS[activeHeroIndex % HERO_BANNERS.length] ?? "/banners/hero-luxury-studio.webp");
  const handleHeroAction = () => {
    if (activeHeroSlide.ctaAction === "request") {
      order();
      return;
    }
    if (activeHeroCategory) {
      setCategory(activeHeroCategory.name);
      const library = document.querySelector<HTMLElement>("#library");
      if (library) window.scrollTo({ top: library.offsetTop - 24, behavior: "smooth" });
      return;
    }
    const library = document.querySelector<HTMLElement>("#library");
    if (library) window.scrollTo({ top: library.offsetTop - 24, behavior: "smooth" });
  };
  return (
    <div className="shell">
      <audio
        ref={audio}
        preload="none"
        onPlay={() => {
          if (cur?.id && !countedPlays.current.has(cur.id)) {
            countedPlays.current.add(cur.id);
            void recordTrackPlay({ data: { trackId: cur.id } }).catch((error) => {
              console.warn("[Studio] Could not record play count", error);
            });
          }
        }}
        onEnded={() => setPlaying(null)}
        onTimeUpdate={(e) => {
          setTime(e.currentTarget.currentTime);
          setDur(e.currentTarget.duration || 0);
          if (cur?.id && e.currentTarget.currentTime > 0)
            localStorage.setItem(`layl-position-${cur.id}`, String(e.currentTarget.currentTime));
        }}
      />

      <header className="top">
        <button
          type="button"
          className="icon-btn mobile-menu-start"
          onClick={() => setMenu(!menu)}
          aria-label="القائمة"
          aria-expanded={menu}
          aria-controls="primary-navigation"
        >
          {menu ? <X size={18} /> : <Menu size={18} />}
        </button>
        <a className="brand" href={initialCategory ? "/" : "#home"}>
          <img
            className="brand-logo"
            src="/logo.webp"
            alt="شعار استوديو ليل الأمسيات"
            width={52}
            height={52}
          />
          <span>
            <b>استوديو ليل الأمسيات</b>
          </span>
        </a>
        <nav id="primary-navigation" aria-label="التنقل الرئيسي" className={menu ? "nav open" : "nav"}>
          <div className="mobile-nav-settings">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label="تبديل المظهر"
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
          <a href={initialCategory ? "/" : "#home"} onClick={() => setMenu(false)}>
            الرئيسية
          </a>
          <div className={openDropdown === "categories" ? "nav-item-drop open" : "nav-item-drop"}>
            <button
              type="button"
              className="nav-drop-trigger"
              aria-expanded={openDropdown === "categories"}
              onClick={() => setOpenDropdown((curr) => (curr === "categories" ? null : "categories"))}
            >
              الأقسام <ChevronDown size={14} />
            </button>
            <div className="nav-drop-panel">
              <button type="button" onClick={() => scrollToLibraryWithFilter({ cat: "الكل", artist: "الكل", version: "all", query: "" })}>
                جميع الأعمال <span>{tracks.length}</span>
              </button>
              {categories.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => scrollToLibraryWithFilter({ cat: item.name, artist: "الكل", version: "all", query: "" })}
                >
                  {item.name}
                </button>
              ))}
              {SUB_OCCASIONS.slice(0, 4).map((sub) => (
                <button
                  type="button"
                  key={sub.title}
                  onClick={() => scrollToLibraryWithFilter({ cat: "الكل", query: sub.searchTerm })}
                >
                  {sub.title}
                </button>
              ))}
            </div>
          </div>
          <div className={openDropdown === "request" ? "nav-item-drop open" : "nav-item-drop"}>
            <button
              type="button"
              className="nav-drop-trigger"
              aria-expanded={openDropdown === "request"}
              onClick={() => setOpenDropdown((curr) => (curr === "request" ? null : "request"))}
            >
              طلب جديد <ChevronDown size={14} />
            </button>
            <div className="nav-drop-panel">
              {CUSTOM_SERVICE_LINKS.map((svc) => (
                <button
                  type="button"
                  key={svc.label}
                  onClick={() => {
                    setOpenDropdown(null);
                    setMenu(false);
                    order(undefined, svc.workType, svc.addon);
                  }}
                >
                  {svc.label}
                </button>
              ))}
            </div>
          </div>
          <div className={openDropdown === "artists" ? "nav-item-drop open" : "nav-item-drop"}>
            <button
              type="button"
              className="nav-drop-trigger"
              aria-expanded={openDropdown === "artists"}
              onClick={() => setOpenDropdown((curr) => (curr === "artists" ? null : "artists"))}
            >
              كبار الفنانين <ChevronDown size={14} />
            </button>
            <div className="nav-drop-panel">
              {artistShowcase.slice(0, 8).map((art) => (
                <button
                  type="button"
                  key={art.name}
                  onClick={() => scrollToLibraryWithFilter({ cat: "الكل", artist: art.name })}
                >
                  {art.name}
                </button>
              ))}
            </div>
          </div>
          <a href={initialCategory ? "/#browse-versions" : "#browse-versions"} onClick={() => setMenu(false)}>
            تصفح النسخ
          </a>
          <a href={initialCategory ? "/#about" : "#about"} onClick={() => setMenu(false)}>
            عن الاستوديو
          </a>
          <button
            className="nav-cta"
            onClick={() => {
              order();
              setMenu(false);
            }}
          >
            اطلب زفتك <ArrowUpLeft size={15} />
          </button>
        </nav>
        <div className="top-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setQuickSearchOpen(true)}
            aria-label="بحث سريع"
            title="بحث سريع"
          >
            <Search size={17} />
          </button>
          <button
            ref={cartTriggerRef}
            className="icon-btn cart-trigger"
            onClick={() => setCartOpen(true)}
            aria-label={`سلة الطلبات، ${cartCount} قطعة`}
          >
            <ShoppingCart size={18} />
            {cartCount > 0 && <span className="cart-count">{cartCount}</span>}
          </button>
          <button
            className="icon-btn theme-toggle-btn"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="تبديل المظهر"
          >
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </header>
      <main>
        {!initialCategory && <>
        <section
          className="hero hero-carousel hero-cinematic"
          id="home"
          onMouseEnter={() => setHeroPaused(true)}
          onMouseLeave={() => setHeroPaused(false)}
          aria-label="واجهة استوديو ليل الأمسيات"
        >
          <div className="hero-cinematic-backdrop" aria-hidden="true">
            <picture>
              {activeHeroSlide.mobileImageUrl && <source media="(max-width: 760px)" srcSet={activeHeroSlide.mobileImageUrl} />}
              <img
              key={activeHeroSlide.id}
              src={heroImage}
              alt={activeHeroSlide.title}
              fetchPriority={activeHeroIndex === 0 ? "high" : "auto"}
              decoding="async"
              width={1600}
              height={900}
              sizes="100vw"
              />
            </picture>
          </div>
          <button
            type="button"
            className="hero-slide-link"
            onClick={handleHeroAction}
            aria-label={`${activeHeroSlide.title} — ${activeHeroSlide.ctaLabel}`}
          />
          {theme === "light" && (
            <div className="hero-note-pill">تتغير البنرات تلقائيًا</div>
          )}
          <div className="hero-cinematic-content">
            <div className="hero-cinematic-copy">
              <div className="hero-cinematic-kicker">
                <i /> {activeHeroSlide.kicker}
              </div>
              <p className="greeting">{greeting()}</p>
              <div className="hero-slide-copy" key={activeHeroSlide.id}>
                <h1 id="hero-slide-title">{activeHeroSlide.title}</h1>
                <p className="lead">{activeHeroSlide.body}</p>
              </div>
              <div className="hero-actions hero-cinematic-actions">
                <button
                  className="gold-btn"
                  onClick={() => {
                    if (activeHeroSlide.ctaAction === "request") {
                      order();
                      return;
                    }
                    if (!activeHeroCategory) {
                      order();
                      return;
                    }
                    setCategory(activeHeroCategory.name);
                    const library = document.querySelector<HTMLElement>("#library");
                    if (library) window.scrollTo({ top: library.offsetTop - 24, behavior: "smooth" });
                  }}
                >
                  {activeHeroSlide.ctaLabel} <ArrowUpLeft size={17} />
                </button>
                <button
                  type="button"
                  className="hero-listen-cta"
                  onClick={() => {
                    if (activeHeroTrack) play(activeHeroTrack);
                    else {
                      const library = document.querySelector<HTMLElement>("#library");
                      if (library) window.scrollTo({ top: library.offsetTop - 24, behavior: "smooth" });
                    }
                  }}
                >
                  <span><Play size={13} fill="currentColor" /></span>
                  {activeHeroTrack ? "استمع إلى عينة" : "تصفح أعمالنا"}
                </button>
              </div>
              <div className="hero-meta hero-cinematic-meta">
                <span><Sparkles /> أعمال تُصنع حول مناسبتكم</span>
                <i />
                <span><MessageCircle /> طلبكم مباشرة عبر واتساب</span>
              </div>
            </div>

            <div className="hero-cinematic-side">
              <div className="hero-cinematic-brand">
                <img src="/logo.webp" alt="شعار استوديو ليل الأمسيات" width={62} height={62} />
                <span>استوديو ليل الأمسيات</span>
              </div>
              {activeHeroTrack ? (
                <div className="hero-audio-card">
                  <div className="hero-audio-art">
                    <img src={activeHeroTrack.coverImageUrl || heroImage} alt="" loading="lazy" decoding="async" width={640} height={360} sizes="(max-width: 760px) 100vw, 38vw" />
                    <button
                      type="button"
                      onClick={() => play(activeHeroTrack)}
                      aria-label={playing === activeHeroTrack.id ? "إيقاف المعاينة" : "تشغيل المعاينة"}
                    >
                      {playing === activeHeroTrack.id ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                    </button>
                  </div>
                  <div className="hero-audio-copy">
                    <span>مقطع مقترح من مكتبة ليل</span>
                    <strong>{activeHeroTrack.title}</strong>
                    <small>{activeHeroTrack.artist} · {activeHeroTrack.duration}</small>
                  </div>
                  <AudioLines className="hero-audio-wave" size={22} />
                </div>
              ) : (
                <a className="hero-audio-card hero-audio-empty" href="#library">
                  <AudioLines size={23} />
                  <span><strong>اكتشف مكتبة ليل</strong><small>استمع إلى نماذج من أعمالنا</small></span>
                  <ArrowUpLeft size={17} />
                </a>
              )}
            </div>
          </div>

          <div className="hero-controls hero-cinematic-controls">
            <span className="hero-counter">
              {String(activeHeroIndex + 1).padStart(2, "0")} / {String(heroSlides.length).padStart(2, "0")}
            </span>
            <div className="hero-dots" role="tablist" aria-label="شرائح الواجهة">
              {heroSlides.map((slide, index) => (
                <button
                  key={slide.id}
                  type="button"
                  className={activeHeroIndex === index ? "hero-dot active" : "hero-dot"}
                  onClick={() => setHeroSlide(index)}
                  aria-label={`عرض شريحة ${index + 1}: ${slide.kicker}`}
                  aria-selected={activeHeroIndex === index}
                  role="tab"
                />
              ))}
            </div>
            <button
              className="hero-arrow"
              type="button"
              onClick={() => setHeroSlide((current) => (current - 1 + heroSlides.length) % heroSlides.length)}
              aria-label="الشريحة السابقة"
            >
              <ChevronRight size={18} />
            </button>
            <button
              className="hero-arrow"
              type="button"
              onClick={() => setHeroSlide((current) => (current + 1) % heroSlides.length)}
              aria-label="الشريحة التالية"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              className="hero-autoplay-toggle"
              type="button"
              onClick={() => setHeroPaused((current) => !current)}
              aria-label={heroPaused ? "تشغيل التبديل التلقائي" : "إيقاف التبديل التلقائي"}
              title={heroPaused ? "تشغيل التبديل التلقائي" : "إيقاف التبديل التلقائي"}
            >
              {heroPaused ? <Play size={13} fill="currentColor" /> : <Pause size={13} />}
            </button>
          </div>
        </section>
        <section className="section best-sellers" aria-label="الأكثر استماعاً">
            <div className="section-head">
              <div><div className="eyebrow"><i /> اختيارات ليل</div><h2>الأكثر <em>استماعاً</em></h2></div>
              <div className="section-head-actions">
                <button
                  type="button"
                  className="pill-link-btn"
                  onClick={() => scrollToLibraryWithFilter({ cat: "الكل", artist: "الكل", version: "all" })}
                >
                  عرض الكل
                </button>
                <button
                  type="button"
                  className="carousel-arrow-btn"
                  onClick={() => scrollCarousel(bestSellerTrackRef, 320)}
                  aria-label="الأعمال التالية"
                >
                  <ChevronRight size={16} />
                </button>
                <button
                  type="button"
                  className="carousel-arrow-btn"
                  onClick={() => scrollCarousel(bestSellerTrackRef, -320)}
                  aria-label="الأعمال السابقة"
                >
                  <ChevronLeft size={16} />
                </button>
              </div>
            </div>
            <div className="best-seller-track" ref={bestSellerTrackRef} aria-busy={loadingTracks}>
              {tracks.length === 0 ? (
                <div className="empty best-seller-loading"><b>{loadingTracks ? "جارٍ تحميل الأعمال..." : "لا توجد أعمال متاحة حالياً"}</b></div>
              ) : [...tracks].sort((a, b) => b.plays - a.plays).slice(0, 8).map((track, index) => (
                <TrackCard key={track.id} track={track} index={index} currency={currency}
                  isLiked={favorites.includes(track.id)} isPlaying={playing === track.id} isLoadingPreview={previewLoadingId === track.id}
                  onToggleFavorite={() => setFavorites((old) => old.includes(track.id) ? old.filter((id) => id !== track.id) : [...old, track.id])}
                  onPlay={() => play(track)} onVideoPlay={() => { stop(); setVideoFor(track); }} onDetails={() => setDetailsFor(track)} onAddToCart={() => addToCart(track)} />
              ))}
            </div>
          </section>
        <section className="section motion-reveal" aria-label="كبار الفنانين" data-reveal>
          <div className="section-head">
            <div><div className="eyebrow"><i /> أصوات الخليج</div><h2>كبار <em>الفنانين</em></h2></div>
            <div className="section-head-actions">
              <button
                type="button"
                className="carousel-arrow-btn"
                onClick={() => scrollCarousel(artistsTrackRef, 320)}
                aria-label="الفنانون السابقون"
              >
                <ChevronRight size={16} />
              </button>
              <button
                type="button"
                className="carousel-arrow-btn"
                onClick={() => scrollCarousel(artistsTrackRef, -320)}
                aria-label="الفنانون التالون"
              >
                <ChevronLeft size={16} />
              </button>
            </div>
          </div>
          <div className="artists-track" ref={artistsTrackRef}>
            {artistShowcase.map((artist) => (
              <button
                type="button"
                className="artist-avatar-btn"
                key={artist.name}
                onClick={() => scrollToLibraryWithFilter({ cat: "الكل", artist: artist.name })}
              >
                <span className="artist-avatar-ring">
                  {artist.image ? (
                    <img src={artist.image} alt={artist.name} loading="lazy" decoding="async" width={160} height={160} sizes="(max-width: 760px) 30vw, 160px" />
                  ) : (
                    <span className="artist-avatar-fallback">{artist.name.slice(0, 1)}</span>
                  )}
                </span>
                <b>{artist.name}</b>
              </button>
            ))}
          </div>
        </section>
        <section className="newdesign-intro" aria-label="عن استوديو ليل الأمسيات">
          <div className="eyebrow">أهلاً بكم في عالم استوديو ليل الأمسيات</div>
          <h2>ليلتك تستحق زفّة استثنائية</h2>
          <p>زفات خاصة تُنفّذ باسم العروس والعريس، وأعذب الأصوات الخليجية، ومعزوفات وشيلات تليق بأجمل مناسباتكم.</p>
          <div className="newdesign-intro-actions">
            <button type="button" onClick={() => document.getElementById("library")?.scrollIntoView({ behavior: "smooth" })}>اكتشف الزفات</button>
            <button type="button" className="secondary" onClick={() => order()}>اطلب زفّتك الخاصة</button>
          </div>
        </section>


        <section className="promo-banner-wrap motion-reveal" aria-label="بطاقة إهداء صوتي" data-reveal>
          <button
            type="button"
            className="promo-banner-btn"
            onClick={() => order(undefined, "إهداء صوتي")}
            aria-label="أهدِ لأحبابك لحظة ما توصف — اطلب إهداءً صوتياً"
          >
            <img src="/banners/hero-gift-mic.webp" alt="أهدِ لأحبابك لحظة ما توصف" loading="lazy" decoding="async" width={1280} height={420} sizes="(max-width: 760px) 100vw, 80vw" />
          </button>
        </section>





        <section className="promo-banner-wrap motion-reveal" aria-label="زفاتكم بدون توتر" data-reveal>
          <button
            type="button"
            className="promo-banner-btn"
            onClick={() => order(undefined, "زفة")}
            aria-label="زفاتكم بدون توتر — احجز زفتك الآن"
          >
            <img src="/banners/hero-floral-aisle.webp" alt="زفاتكم بدون توتر — حنا ننفذ زفتك بكل التفاصيل" loading="lazy" decoding="async" width={1280} height={420} sizes="(max-width: 760px) 100vw, 80vw" />
          </button>
        </section>

        
        </>}
        <section className="section motion-reveal" id="library" data-reveal>
          <div className="section-head parallax-target" data-parallax="0.035">
            <div>
              <div className="eyebrow">
                <i /> {initialCategory ? "القسم المختار" : "مكتبة الاستوديو"}
              </div>
              <h2>
                {initialCategory ? <> {initialCategory} <em>استوديو ليل الأمسيات</em></> : <>أعمال تلامس <em>الإحساس</em></>}
              </h2>
            </div>
            <p>{initialCategory ? "تصفح الأعمال المتاحة في هذا القسم، استمع إلى المعاينات وإضافة الاختيارات إلى السلة متاحة مباشرة." : "استكشف نماذج من أعمالنا، لتحديد الإحساس الأقرب إلى المناسبة."}</p>
          </div>
          {discountedTracks.length > 0 && (
            <aside className="discount-announcement" aria-label="عروض وخصومات حالية">
              <div className="discount-announcement-icon"><Sparkles size={21} /></div>
              <div className="discount-announcement-copy">
                <strong>عروض وخصومات استوديو ليل الأمسيات</strong>
                <span>خصومات فعلية على {discountedTracks.length.toLocaleString("en-US")} من الأعمال المختارة. اطّلع على السعر قبل وبعد التخفيض.</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCategory("الكل");
                  setOnlyFav(false);
                  setOnlyDiscounts(true);
                  setSearch("");
                  setVer("all");
                  setArtistFilter("الكل");
                  setMoodFilter("الكل");
                  document.getElementById("library")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                شاهد الخصومات <ArrowUpLeft size={16} />
              </button>
            </aside>
          )}
          <div className="tools">
            {!initialCategory && <div className="tabs">
              {["الكل", ...categories.map((item) => item.name), "مخصص"].map((c) => (
                <button
                  key={c}
                  className={category === c ? "tab active" : "tab"}
                  onClick={() => {
                    setCategory(c);
                    setOnlyFav(false);
                    setOnlyDiscounts(false);
                  }}
                >
                  {c}
                </button>
              ))}
            </div>}
            <div className="tool-right">
              {discountedTracks.length > 0 && (
                <button
                  className={onlyDiscounts ? "fav selected" : "fav"}
                  onClick={() => setOnlyDiscounts((current) => !current)}
                  aria-pressed={onlyDiscounts}
                >
                  <Sparkles size={15} /> {onlyDiscounts ? "عرض كل الأعمال" : `الخصومات (${discountedTracks.length})`}
                </button>
              )}
              <button
                className={onlyFav ? "fav selected" : "fav"}
                onClick={() => setOnlyFav(!onlyFav)}
              >
                <Heart size={15} /> المفضلة
              </button>
              <label className="search" htmlFor="library-search">
                <Search size={16} />
                <input
                  id="library-search"
                  name="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث عن عمل..."
                />
              </label>
            </div>
          </div>
          <div className="vfilter">
            {([["all", "كل النسخ"], ...Object.entries(VL)] as [string, string][]).map(([k, l]) => (
              <button
                key={k}
                className={ver === k ? "tab active" : "tab"}
                onClick={() => setVer(k)}
              >
                {l}
              </button>
            ))}
          </div>
          <button type="button" className="mobile-filter-trigger" onClick={() => setFiltersOpen(true)} aria-haspopup="dialog"><SlidersHorizontal size={16} /> تصفية وترتيب {activeFilterCount > 0 && <span>{activeFilterCount}</span>}</button>
          <div className="smart-filters" aria-label="مرشحات إضافية">
            <div className="smart-filter-item">
              <span>الإحساس</span>
              <LaylSelect
                ariaLabel="تصفية حسب الإحساس"
                value={moodFilter}
                onChange={setMoodFilter}
                options={MOODS.map((mood) => ({ value: mood, label: mood }))}
              />
            </div>
            <div className="smart-filter-item">
              <span>الفنان</span>
              <LaylSelect
                ariaLabel="تصفية حسب الفنان"
                value={artistFilter}
                onChange={setArtistFilter}
                options={artists.map((artist) => ({ value: artist, label: artist }))}
              />
            </div>
            <div className="smart-filter-item">
              <span>ترتيب</span>
              <LaylSelect
                ariaLabel="ترتيب الأعمال"
                value={sortBy}
                onChange={setSortBy}
                options={[
                  { value: "featured", label: "اختيار الاستوديو" },
                  { value: "newest", label: "الأحدث" },
                  { value: "plays", label: "الأكثر استماعًا" },
                  { value: "title", label: "أبجديًا" },
                ]}
              />
            </div>
          </div>
          {isDemoCatalog && (
            <div className="demo-catalog-notice">
              <span><b>معاينة كتالوج تجريبية:</b> هذه الأعمال معروضة بأسعار وبيانات تجريبية لاستعراض شكل البطاقات والبحث والسلة؛ تظهر أعمالكم الحقيقية تلقائياً عند الربط بقاعدة البيانات.</span>
            </div>
          )}
          <div className="cards motion-stagger">
            {visible.slice(0, visibleCount).map((t, i) => (
              <TrackCard key={t.id} track={t} index={i} currency={currency}
                isLiked={favorites.includes(t.id)} isPlaying={playing === t.id} isLoadingPreview={previewLoadingId === t.id}
                onToggleFavorite={() => setFavorites((old) => old.includes(t.id) ? old.filter((id) => id !== t.id) : [...old, t.id])}
                onPlay={() => play(t)} onVideoPlay={() => { stop(); setVideoFor(t); }} onDetails={() => setDetailsFor(t)} onAddToCart={() => addToCart(t)} />
            ))}
            {loadingTracks && (
              <div className="empty">
                <Music2 />
                <b>جارٍ تحميل الأعمال...</b>
              </div>
            )}
            {!loadingTracks && visible.length === 0 && (
              <div className="empty">
                <Music2 />
                <b>لا توجد أعمال مطابقة</b>
                <span>جرّب تغيير البحث أو التصنيف.</span>
              </div>
            )}
          </div>
          {visible.length > visibleCount && <div className="library-more-wrap"><button type="button" className="library-more-btn" onClick={() => setVisibleCount((count) => count + 6)}>عرض المزيد من الأعمال ({visible.length - visibleCount} متبقية)</button></div>}
          <div className="library-foot">
            <span>نعمل على إضافة المزيد من الحكايات الصوتية</span>
            <span>{Math.min(visible.length, visibleCount)} من {visible.length} أعمال</span>
          </div>
        </section>
        {!initialCategory && <>
        <section className="section category-showcase motion-reveal" aria-label="المناسبات الرئيسية" data-reveal>
          <div className="section-head">
            <div><div className="eyebrow"><i /> تصفّح حسب القسم</div><h2>تصفح <em>المناسبات</em></h2></div>
            <div className="section-head-actions">
              <button
                type="button"
                className="pill-link-btn"
                onClick={() => scrollToLibraryWithFilter({ cat: "الكل", artist: "الكل", version: "all", query: "" })}
              >
                عرض الكل
              </button>
            </div>
          </div>
          <div className="occasions-2col">
            {categories.slice(0, 5).map((item, index) => {
              const cover =
                item.coverImageUrl ||
                tracks.find((track) => track.category === item.name && track.coverImageUrl)?.coverImageUrl ||
                FALLBACK_COVERS[index % FALLBACK_COVERS.length];
              return (
                <button
                  type="button"
                  className="occasion-tile"
                  key={item.id}
                  onClick={() => {
                    if (isDemoCatalog) scrollToLibraryWithFilter({ cat: item.name, artist: "الكل", version: "all", query: "" });
                    else window.location.assign(`/category/${encodeURIComponent(item.slug)}`);
                  }}
                >
                  {cover && <img src={cover} alt="" loading="lazy" decoding="async" width={640} height={360} sizes="(max-width: 760px) 45vw, 30vw" />}
                  <span className="occasion-tile-label">
                    <b>{item.name}</b>
                    <small>{item.subtitle || "استكشف الأعمال المتاحة في هذا القسم"}</small>
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              className="occasion-tile"
              onClick={() => order(undefined, "زفة")}
            >
              <img src="/banners/hero-luxury-studio.webp" alt="" loading="lazy" decoding="async" width={1280} height={720} sizes="(max-width: 760px) 100vw, 50vw" />
              <span className="occasion-tile-label">
                <b>أنشئ طلبك الخاص</b>
                <small>زفة أو شيلة تُنفّذ بالأسماء حسب ذوقك</small>
              </span>
            </button>
          </div>
          <div className="sub-occasions-grid">
            {(managedOccasions.length ? managedOccasions.map((item) => ({title:item.name,searchTerm:item.searchTerm || item.name,image:item.imageUrl || "/covers/aqbalat-bilhoun.webp",id:item.id})) : SUB_OCCASIONS.map((item) => ({...item,id:item.title}))).map((sub) => (
              <button
                type="button"
                className="sub-occasion-tile"
                key={sub.id}
                onClick={() => scrollToLibraryWithFilter({ cat: "الكل", query: sub.searchTerm })}
              >
                <img src={sub.image} alt="" loading="lazy" decoding="async" width={640} height={420} sizes="(max-width: 760px) 90vw, 360px" />
                <span>{sub.title}</span>
              </button>
            ))}
          </div>

        </section>
        <section className="promo-banner-wrap motion-reveal" aria-label="كتابة الأشعار والقصائد الخاصة" data-reveal>
          <button
            type="button"
            className="promo-banner-btn"
            onClick={() => order(undefined, "زفة", "كتابة قصيدة خاصة")}
            aria-label="مين ما يحب القصيد — اطلب قصيدة خاصة"
          >
            <img src="/banners/hero-poetry-quill.webp" alt="سحر القصيد — نكتب لك أجمل الأشعار" loading="lazy" decoding="async" width={1280} height={420} sizes="(max-width: 760px) 100vw, 80vw" />
          </button>
        </section>
        <section className="section motion-reveal" id="browse-versions" data-reveal>
          <div className="section-head">
            <div>
              <div className="eyebrow"><i /> تصفّح حسب النسخة</div>
              <h2>تصفح حسب <em>النسخة الصوتية</em></h2>
            </div>
            <p>موسيقى كاملة، إيقاع ودف، مؤثرات بدون موسيقى، أو صوت صافي.</p>
          </div>
          <div className="version-browse-top">
            <button
              type="button"
              className="version-card"
              onClick={() => scrollToLibraryWithFilter({ cat: "الكل", version: "full" })}
            >
              <span className="version-badge-gold">توزيع موسيقي كامل</span>
              <strong>موسيقى كاملة</strong>
              <span>أوركسترا وتوزيع استوديو احترافي</span>
            </button>
            <button
              type="button"
              className="version-card"
              onClick={() => scrollToLibraryWithFilter({ cat: "الكل", version: "daf" })}
            >
              <span className="version-badge-nomusic">بدون موسيقى</span>
              <strong>إيقاع ودف</strong>
              <span>إيقاعات خليجية ودفوف إسلامية نقية</span>
            </button>
          </div>
          <div className="version-browse-bottom">
            <button
              type="button"
              className="version-card"
              onClick={() => scrollToLibraryWithFilter({ cat: "الكل", version: "fx" })}
            >
              <span className="version-badge-nomusic">بدون موسيقى</span>
              <strong>مؤثرات صوتية</strong>
              <span>زفات ومقدمات بمؤثرات سينمائية</span>
            </button>
            <button
              type="button"
              className="version-card"
              onClick={() => scrollToLibraryWithFilter({ cat: "الكل", version: "pure" })}
            >
              <span className="version-badge-nomusic">بدون موسيقى</span>
              <strong>نسخة صافية</strong>
              <span>صوت نقي بدون إيقاع أو موسيقى</span>
            </button>
            <button
              type="button"
              className="version-card"
              onClick={() => scrollToLibraryWithFilter({ cat: "الكل", query: "معزوف" })}
            >
              <span className="version-badge-gold">ناي وعود</span>
              <strong>معزوفات خاصة</strong>
              <span>مقطوعات ناي وعود هادئة للاستقبال والكوشة</span>
            </button>
          </div>
        </section>
        <section className="section motion-reveal" id="music-spotlight" data-reveal>
          <div className="section-head">
            <div>
              <div className="eyebrow"><i /> المعاينات الموسيقية</div>
              <h2>استمع لأجواء <em>استوديو ليل الأمسيات</em></h2>
            </div>
            <p>مقاطع صوتية حقيقية من مكتبة الاستوديو بتوزيع نقي وجودة احترافية.</p>
          </div>
          <div className="music-spotlight">
            <div className="music-spotlight-copy">
              <h3>{spotlightTrack ? `معاينة: ${spotlightTrack.title}` : "استمع لأجواء ليل"}</h3>
              <p>
                {spotlightTrack
                  ? `${spotlightTrack.artist} · ${spotlightTrack.category} — اضغط للتشغيل الفوري عبر مشغل الاستوديو.`
                  : "تُربط المعاينات الصوتية بالأعمال فور رفعها من لوحة الإدارة."}
              </p>
            </div>
            <div className="music-spotlight-controls">
              {spotlightTrack && (
                <>
                  <button
                    type="button"
                    className="music-spotlight-play"
                    onClick={() => play(spotlightTrack)}
                  >
                    {playing === spotlightTrack.id ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
                    {playing === spotlightTrack.id ? "إيقاف المعاينة" : "تشغيل المعاينة"}
                  </button>
                  <span className="music-spotlight-meta">♫ {spotlightTrack.duration}</span>
                </>
              )}
            </div>
          </div>
        </section>
        <section className="section motion-reveal" id="special" data-reveal>
          <div className="custom">
            <div className="custom-icon parallax-target" data-parallax="0.04">
              <AudioLines />
            </div>
            <div>
              <div className="eyebrow">
                <i /> زفّتك الخاصة
              </div>
              <h2>زفّتك الخاصة تبدأ من هنا</h2>
              <p>تحديد العمل المناسب، وتدوين اسم العروس واسم المعرس، مع ترك تفاصيل التنفيذ والتجهيز علينا.</p>
            </div>
            <button className="gold-btn" onClick={() => order()}>
              اطلب زفّتك الخاصة <ArrowUpLeft />
            </button>
          </div>
        </section>
        <section className="section motion-reveal" aria-label="خطوات طلب الزفة" data-reveal>
          <div className="section-head">
            <div>
              <div className="eyebrow"><i /> خطوات واضحة</div>
              <h2>كيف تطلب <em>زفّتك؟</em></h2>
            </div>
            <p>رحلة سلسة من اختيار العمل حتى استلام النسخة النهائية.</p>
          </div>
          <div className="steps-grid">
            <div className="step-card">
              <strong>01 — تحديد العمل</strong>
              <span>تصفح التصنيفات والاستماع إلى المعاينة الصوتية المناسبة.</span>
            </div>
            <div className="step-card">
              <strong>02 — كتابة الأسماء</strong>
              <span>تدوين اسم العروس واسم المعرس بدقة وتحديد النسخة الصوتية.</span>
            </div>
            <div className="step-card">
              <strong>03 — إرسال الطلب</strong>
              <span>إضافة الاختيارات إلى السلة أو تقديم طلب مخصص في ثوانٍ.</span>
            </div>
            <div className="step-card">
              <strong>04 — استلم عبر واتساب</strong>
              <span>نؤكد معك التفاصيل ونجهز الملف النهائي بأعلى جودة.</span>
            </div>
          </div>
        </section>
        <section className="quote motion-reveal" id="about" data-reveal>
          <div>“</div>
          <p className="parallax-target" data-parallax="0.055">
            ليست مجرد زفة؛ إنها نغمة تبقى
            <br />
            كلما عادت الذاكرة إلى تلك الليلة.
          </p>
          <small>استوديو ليل الأمسيات — نصنع صوت لحظتكم</small>
        </section>
        <Reviews />
        </>}
      </main>
      <footer className="footer" id="contact">
        <div className="footer-main">
          <a className="brand" href="#home">
            <img
              className="brand-logo"
              src="/logo.webp"
              alt="شعار استوديو ليل الأمسيات"
              width={48}
              height={48}
            />
            <span>
              <b>استوديو ليل الأمسيات</b>
            </span>
          </a>
          <div className="footer-intro">
            <b>زفات خاصة، كورال، شيلات ومعزوفات</b>
            <span>بكل حب لأجمل لياليكم • تواصلوا معنا مباشرة عبر القناة الأنسب لكم.</span>
          </div>
          <div className="footer-links">
            <a href="#library">الأعمال</a>
            <a href="#special">الزفات الخاصة</a>
            <a href="#about">عن الاستوديو</a>
            <a href="/admin">إدارة الاستوديو</a>
          </div>
        </div>
        <div className="footer-contacts" aria-label="بيانات التواصل والحسابات">
          {CONTACTS.map(([label, value, href]) => {
            const external = href.startsWith("http");
            return (
              <a
                className="footer-contact"
                dir="rtl"
                href={href}
                key={`${label}-${value}`}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
                aria-label={`${label}: ${value}`}
              >
                <span className="footer-contact-icon">{contactIcon(href)}</span>
                <span className="footer-contact-copy">
                  <small>{label}</small>
                  <b dir="ltr">{value}</b>
                </span>
                <ExternalLink className="footer-contact-arrow" size={14} />
              </a>
            );
          })}
        </div>
        <div className="footer-trust-bar">
          <div className="footer-pay-badges" aria-label="وسائل الدفع والتوثيق">
            <span className="pay-badge">مدى Mada</span>
            <span className="pay-badge">Visa / Mastercard</span>
            <span className="pay-badge">Apple Pay</span>
            <span className="pay-badge">تحويل بنكي</span>
            <span className="pay-badge">تسليم وتوثيق عبر واتساب</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} استوديو ليل الأمسيات — جميع الحقوق محفوظة.</span>
          <span>الأسعار بالريال السعودي الأساس • العملات الأخرى للعرض التقريبي.</span>
        </div>
      </footer>
      <a
        href={`https://wa.me/${WHATSAPP_NUMBER}`}
        target="_blank"
        rel="noopener noreferrer"
        className={cur ? "floating-wa dock-raised" : "floating-wa"}
        aria-label="تواصل معنا عبر واتساب"
      >
        <MessageCircle size={20} />
        <span>اتصل بنا</span>
      </a>
      {showScrollTop && (
        <button
          type="button"
          className={cur ? "scroll-top-btn dock-raised" : "scroll-top-btn"}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="العودة إلى الأعلى"
        >
          <ArrowUp size={18} />
        </button>
      )}
      {cur && (
        <div ref={dockElementRef} className={dockExpanded ? "dock expanded" : "dock compact"}>
          <span className="dock-meta">
            <b>{cur.title}</b>
            <small>{cur.artist}</small>
          </span>
          <button
            className="dock-dismiss"
            onClick={() => {
              stop();
              setDock(null);
            }}
            aria-label="إغلاق المشغل"
          >
            <X size={16} />
          </button>
          <button
            className="dock-toggle"
            onClick={() => setDockExpanded((expanded) => !expanded)}
            aria-label={dockExpanded ? "تصغير المشغل" : "توسيع المشغل"}
          >
            {dockExpanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
          <button className="icon-btn dock-prev" onClick={() => step(-1)} aria-label="السابق">
            <SkipForward />
          </button>
          <button className="gold-btn dock-play" onClick={() => play(cur)} aria-label="تشغيل أو إيقاف">
            {playing === cur.id ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button className="icon-btn dock-next" onClick={() => step(1)} aria-label="التالي">
            <SkipBack />
          </button>
          <span className="dock-seek" dir="ltr">
            <small>{fmt(time)}</small>
            <input
              type="range"
              min={0}
              max={dur || 1}
              step={0.1}
              value={time}
              onChange={(e) => seek(+e.target.value)}
              aria-label="التقدم"
            />
            <small>{fmt(dur)}</small>
          </span>
          <span className="dock-vers">
            {cur.versions.map((v) => (
              <button
                key={v}
                className={mode === v ? "tab active" : "tab"}
                onClick={() => {
                  setMode(v);
                }}
              >
                {VL[v]}
              </button>
            ))}
          </span>
          <button className="gold-btn" onClick={() => order(cur)}>
            اطلب هذه باسمك
          </button>
        </div>
      )}
      <DialogPrimitive.Root open={quickSearchOpen} onOpenChange={setQuickSearchOpen}>
        <DialogPrimitive.Portal>
          {quickSearchOpen && <DialogPrimitive.Overlay className="dialog-overlay" />}
          <DialogPrimitive.Content className="modal quick-search-modal dialog-content" aria-describedby="quick-search-description">
            <button className="close" onClick={() => setQuickSearchOpen(false)} aria-label="إغلاق البحث">
              <X size={18} />
            </button>
            <DialogPrimitive.Title className="eyebrow"><i /> البحث السريع</DialogPrimitive.Title>
            <p id="quick-search-description" className="sr-only">ابحث عن زفة أو فنان أو مناسبة.</p>
            <h2>ابحث عن زفّتك أو فنانك</h2>
            <div className="quick-search-input-row">
              <Search size={17} />
              <input
                ref={quickSearchInputRef}
                id="quick-search-input"
                name="quickSearch"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="اكتب اسم الزفة، الفنان، أو المناسبة..."
              />
            </div>
            <div className="quick-search-group">
              <h4>التصنيفات الأكثر بحثاً</h4>
              <div className="quick-search-chips">
                {["زفات طلة", "زفات ملكة", "شيلات", "بدون موسيقى", "عبدالمجيد عبدالله", "معزوفات"].map((chip) => (
                  <button
                    type="button"
                    key={chip}
                    className="quick-search-chip"
                    onClick={() => {
                      setQuickSearchOpen(false);
                      scrollToLibraryWithFilter({ cat: "الكل", query: chip === "شيلات" ? "شيلة" : chip });
                    }}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
            {quickSearchMatches.length > 0 && (
              <div className="quick-search-group">
                <h4>{quickQuery.trim() ? "نتائج البحث" : "الأعمال الأكثر بحثاً"}</h4>
                <div className="quick-search-results">
                  {quickSearchMatches.map((item, idx) => (
                    <button
                      type="button"
                      key={item.id}
                      className="quick-search-item"
                      onClick={() => {
                        setQuickSearchOpen(false);
                        setDetailsFor(item);
                      }}
                    >
                      <img src={item.coverImageUrl || getFallbackTrackCover(item, idx)} alt="" loading="lazy" decoding="async" width={640} height={360} sizes="(max-width: 760px) 80vw, 320px" />
                      <span>
                        <b>{item.title}</b>
                        <small>{item.artist} · {item.category}</small>
                      </span>
                      <ArrowUpLeft size={16} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      {videoFor && <TrackVideoModal track={videoFor} close={() => setVideoFor(null)} />}
      {detailsFor && (
        <TrackDetailsModal
          track={detailsFor}
          currency={currency}
          playing={playing === detailsFor.id}
          play={() => play(detailsFor)}
          addToCart={() => addToCart(detailsFor)}
          order={() => order(detailsFor)}
          share={() => void share(detailsFor)}
          close={() => setDetailsFor(null)}
        />
      )}
      {request && (
        <RequestModal
          preset={preset}
          initialWorkType={requestWorkType}
          initialAddon={requestAddon}
          close={() => setRequest(false)}
          cartItems={cart}
          tracks={tracks}
          clearCart={() => setCart([])}
        />
      )}
      <DialogPrimitive.Root open={cartOpen} onOpenChange={(open) => open ? setCartOpen(true) : closeCartDrawer()}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="drawer-backdrop open" />
          <DialogPrimitive.Content className="cart-drawer open" aria-describedby="cart-drawer-description">
            <DialogPrimitive.Title className="sr-only">سلة الطلبات</DialogPrimitive.Title>
        <div className="drawer-head">
          <h2>سلة طلباتك</h2>
          <button className="icon-btn" onClick={closeCartDrawer} aria-label="إغلاق السلة">
            <X size={18} />
          </button>
        </div>
        <p id="cart-drawer-description" className="drawer-note">
          يمكن إضافة الزفات والأعمال المطلوبة، ثم إرسال الطلب عبر واتساب لتأكيد التفاصيل والتسليم.
        </p>
        <div className="drawer-body">
          {cartTracks.length === 0 ? (
            <p className="intro">السلة فارغة حاليًا. يمكن تصفح المكتبة وإضافة الأعمال المطلوبة.</p>
          ) : (
            <div className="cart-lines">
              {cartTracks.map(({ track, quantity }) => {
                const unitSAR = getActiveTrackPrice(track.priceSAR, track.discountPriceSAR) ?? 0;
                return (
                  <div className="cart-line" key={track.id}>
                    <div className="cart-line-copy">
                      <b>{track.title}</b>
                      <small>{track.category} · {formatMoney(unitSAR, currency)}</small>
                    </div>
                    <div className="cart-quantity">
                      <button onClick={() => changeCartQuantity(track.id, -1)} aria-label="تقليل الكمية"><Minus size={14} /></button>
                      <b>{quantity}</b>
                      <button onClick={() => changeCartQuantity(track.id, 1)} aria-label="زيادة الكمية"><Plus size={14} /></button>
                    </div>
                    <strong>{formatMoney(unitSAR * quantity, currency)}</strong>
                    <button
                      className="cart-remove"
                      onClick={() => setCart((current) => current.filter((item) => item.trackId !== track.id))}
                      aria-label="حذف من السلة"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {cartTracks.length > 0 && (
          <div className="drawer-footer">
            <div className="cart-total">
              <span>الإجمالي</span>
              <b>{formatMoney(cartTotal, currency)}</b>
            </div>
            {currency !== "SAR" && (
              <small>الإجمالي المعتمد بالريال السعودي: {cartTotal.toLocaleString("en-US")} ر.س</small>
            )}
            <button
              className="gold-btn submit"
              onClick={() => {
                setCartOpen(false);
                setPreset("");
                setRequest(true);
              }}
            >
              متابعة الطلب عبر واتساب <MessageCircle size={16} />
            </button>
            <small>يُحفظ الطلب في الاستوديو أولاً ثم يفتح واتساب برسالة جاهزة للمراجعة.</small>
          </div>
        )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      {filtersOpen && (
        <DialogPrimitive.Root open={filtersOpen} onOpenChange={setFiltersOpen}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="dialog-overlay" />
            <DialogPrimitive.Content className="mobile-filters-sheet dialog-content" aria-describedby="mobile-filters-description">
              <div className="mobile-filters-heading">
                <DialogPrimitive.Title>تصفية وترتيب الأعمال</DialogPrimitive.Title>
                <DialogPrimitive.Close asChild><button type="button" className="icon-btn" aria-label="إغلاق التصفية"><X size={18}/></button></DialogPrimitive.Close>
              </div>
              <p id="mobile-filters-description">حدد الخيارات لتضييق قائمة الأعمال، وسيتم تحديث النتائج مباشرة.</p>
              <div className="smart-filters mobile-smart-filters">
                <div className="smart-filter-item"><span>الإحساس</span><LaylSelect ariaLabel="تصفية حسب الإحساس" value={moodFilter} onChange={setMoodFilter} options={MOODS.map((mood) => ({ value: mood, label: mood }))}/></div>
                <div className="smart-filter-item"><span>الفنان</span><LaylSelect ariaLabel="تصفية حسب الفنان" value={artistFilter} onChange={setArtistFilter} options={artists.map((artist) => ({ value: artist, label: artist }))}/></div>
                <div className="smart-filter-item"><span>ترتيب</span><LaylSelect ariaLabel="ترتيب الأعمال" value={sortBy} onChange={setSortBy} options={[{value:"featured",label:"اختيار الاستوديو"},{value:"newest",label:"الأحدث"},{value:"plays",label:"الأكثر استماعًا"},{value:"title",label:"أبجديًا"}]}/></div>
              </div>
              <div className="mobile-filters-actions">
                <button type="button" className="listen" onClick={() => {setMoodFilter("الكل");setArtistFilter("الكل");setSortBy("featured");setVer("all");setOnlyFav(false);setOnlyDiscounts(false);setSearch("");}}>مسح التصفية</button>
                <button type="button" className="gold-btn" onClick={() => setFiltersOpen(false)}>عرض {visible.length} نتيجة</button>
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      )}
      {filtersOpen && (
        <DialogPrimitive.Root open={filtersOpen} onOpenChange={setFiltersOpen}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="dialog-overlay" />
            <DialogPrimitive.Content className="mobile-filters-sheet dialog-content" aria-describedby="mobile-filters-description">
              <div className="mobile-filters-heading">
                <DialogPrimitive.Title>تصفية وترتيب الأعمال</DialogPrimitive.Title>
                <DialogPrimitive.Close asChild><button type="button" className="icon-btn" aria-label="إغلاق التصفية"><X size={18}/></button></DialogPrimitive.Close>
              </div>
              <p id="mobile-filters-description">حدد الخيارات لتضييق قائمة الأعمال، وستتحدث النتائج مباشرة.</p>
              <div className="smart-filters mobile-smart-filters">
                <div className="smart-filter-item"><span>الإحساس</span><LaylSelect ariaLabel="تصفية حسب الإحساس" value={moodFilter} onChange={setMoodFilter} options={MOODS.map((mood) => ({ value: mood, label: mood }))}/></div>
                <div className="smart-filter-item"><span>الفنان</span><LaylSelect ariaLabel="تصفية حسب الفنان" value={artistFilter} onChange={setArtistFilter} options={artists.map((artist) => ({ value: artist, label: artist }))}/></div>
                <div className="smart-filter-item"><span>ترتيب</span><LaylSelect ariaLabel="ترتيب الأعمال" value={sortBy} onChange={setSortBy} options={[{value:"featured",label:"اختيار الاستوديو"},{value:"newest",label:"الأحدث"},{value:"plays",label:"الأكثر استماعًا"},{value:"title",label:"أبجديًا"}]}/></div>
              </div>
              <div className="mobile-filters-actions">
                <button type="button" className="listen" onClick={() => {setMoodFilter("الكل");setArtistFilter("الكل");setSortBy("featured");setVer("all");setOnlyFav(false);setOnlyDiscounts(false);setSearch("");}}>مسح التصفية</button>
                <button type="button" className="gold-btn" onClick={() => setFiltersOpen(false)}>عرض {visible.length} نتيجة</button>
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      )}
      {toast && (
        <div className="toast">
          <CheckCircle2 size={17} />
          {toast}
        </div>
      )}
    </div>
  );
}
function TrackVideoModal({ track, close }: { track: Track; close: () => void }) {
  const embedUrl = getYouTubeVideos(track.youtubeUrl)[0]?.embedUrl ?? null;
  const hasHostedVideo = track.mediaType === "video" && Boolean(track.videoUrl);
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && close()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay" />
        <DialogPrimitive.Content className="modal track-video-modal dialog-content" aria-describedby="track-video-description">
          <button className="close" onClick={close} aria-label="إغلاق مشغل الفيديو"><X /></button>
          <DialogPrimitive.Title className="eyebrow"><i /> {track.title}</DialogPrimitive.Title>
          <p id="track-video-description" className="sr-only">مشغل فيديو العمل. استخدم أدوات التحكم داخل المشغل.</p>
          {hasHostedVideo ? (
            <video className="track-video-player-frame" src={track.videoUrl ?? undefined} controls autoPlay playsInline preload="metadata" poster={track.videoThumbnailUrl || undefined} aria-label={`فيديو ${track.title}`} />
          ) : embedUrl ? (
            <iframe className="track-video-player-frame" src={embedUrl} title={`فيديو ${track.title}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
          ) : (
            <div className="track-video-unavailable" role="status">الفيديو غير متاح حالياً. حدّث الصفحة أو تواصل مع الاستوديو.</div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function ProductYouTubeVideos({ videos }: { videos: YouTubeVideoItem[] }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  return (
    <section className="product-youtube-section" aria-label="مشاهدة نسخ العمل">
      <div className="product-youtube-heading"><h3>شاهد نسخ العمل</h3><p>شغّل النسخة التي تناسب مناسبتك دون مغادرة المتجر.</p></div>
      <div className="product-youtube-list">
        {videos.map((video) => (
          <article className="product-youtube-item" data-orientation={video.isVertical ? "vertical" : "landscape"} key={video.videoId}>
            <div className="product-youtube-preview">
              {activeId === video.videoId ? (
                <iframe src={video.embedUrl} title={video.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
              ) : (
                <button type="button" onClick={() => setActiveId(video.videoId)} aria-label={`تشغيل ${video.title}`}>
                  <img src={`https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`} alt={`معاينة ${video.title}`} loading="lazy" onError={(event) => { event.currentTarget.src = `https://i.ytimg.com/vi/${video.videoId}/mqdefault.jpg`; }} />
                  <span className="product-youtube-play"><Play size={25} fill="currentColor" /></span>
                </button>
              )}
            </div>
            <div className="product-youtube-caption"><strong>{video.title}</strong>{activeId === video.videoId && <button type="button" onClick={() => setActiveId(null)}>إيقاف المشغل</button>}</div>
          </article>
        ))}
      </div>
    </section>
  );
}

function TrackDetailsModal({
  track,
  currency,
  playing,
  play,
  addToCart,
  order,
  share,
  close,
}: {
  track: Track;
  currency: CurrencyCode;
  playing: boolean;
  play: () => void;
  addToCart: () => void;
  order: () => void;
  share: () => void;
  close: () => void;
}) {
  const detailCover = track.coverImageUrl || getFallbackTrackCover(track, 0);
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && close()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay" />
        <DialogPrimitive.Content className="modal track-details-modal dialog-content" aria-describedby="track-details-description">
        <button className="close" onClick={close} aria-label="إغلاق">
          <X />
        </button>
        <DialogPrimitive.Title className="eyebrow"><i /> تفاصيل العمل</DialogPrimitive.Title>
        <p id="track-details-description" className="sr-only">تفاصيل العمل الصوتي وخيارات الطلب.</p>
        {track.mediaType !== "video" && <img
          src={detailCover}
          alt={track.title}
          style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: 8, marginTop: 10 }}
        />}
        <h2>{track.title}</h2>
        <p className="detail-artist">{track.artist}</p>
        <div className="detail-meta">
          <span>{track.category}</span>
          <span>{moodOf(track)}</span>
          <span>{track.duration}</span>
          <span>{track.plays} تشغيل</span>
        </div>
        <p className="intro">{track.description}</p>
        <TrackPrice track={track} currency={currency} />
        <div className="detail-versions">
          {track.versions.map((version) => (
            <span key={version}>{VL[version]}</span>
          ))}
        </div>
        {getYouTubeVideos(track.youtubeUrl).length > 0 && <ProductYouTubeVideos videos={getYouTubeVideos(track.youtubeUrl)} />}
        <div className="detail-actions">
          <button className="gold-btn" onClick={play}>
            {playing ? <Pause size={15} /> : <Play size={15} />}
            {playing ? "إيقاف المعاينة" : "استمع إلى المعاينة"}
          </button>
          <button
            className="gold-btn"
            onClick={() => {
              addToCart();
              close();
            }}
            disabled={getActiveTrackPrice(track.priceSAR, track.discountPriceSAR) === null}
          >
            <ShoppingCart size={15} /> إضافة للسلة
          </button>
          <button className="listen" onClick={order}>
            <MessageCircle size={14} /> اطلبها باسمك
          </button>
          <button className="listen" onClick={share}>
            <Share2 size={14} /> مشاركة
          </button>
        </div>
        {track.lyrics && (
          <div className="detail-lyrics">
            <b>لمحة من الكلمات</b>
            <pre>{track.lyrics}</pre>
          </div>
        )}
        <small className="note">الأسعار المعروضة بالريال السعودي، ويُحفظ سعر كل عمل وقت إنشاء الطلب.</small>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
function RequestModal({
  close,
  preset,
  initialWorkType = "زفة",
  initialAddon,
  cartItems = [],
  tracks = [],
  clearCart,
}: {
  close: () => void;
  preset: string;
  initialWorkType?: WorkTypeOption;
  initialAddon?: string | undefined;
  cartItems?: CartLine[];
  tracks?: Track[];
  clearCart?: () => void;
}) {
  const saveOrder = useServerFn(submitOrder);
  const [name, setName] = useState(""),
    [brideName, setBrideName] = useState(""),
    [groomName, setGroomName] = useState(""),
    [country, setCountry] = useState("السعودية"),
    [executionMode, setExecutionMode] = useState<"تنفيذ حسب الطلب" | "جاهز مع تخصيص" | "استشارة قبل التنفيذ">("تنفيذ حسب الطلب"),
    [type, setType] = useState<WorkTypeOption>(initialWorkType),
    [occasion, setOccasion] = useState(""),
    [date, setDate] = useState(""),
    [details, setDetails] = useState(preset ? "مرجع: " + preset : ""),
    [phone, setPhone] = useState(""),
    [website, setWebsite] = useState(""),
    [ver, setVer] = useState(""),
    [adds, setAdds] = useState<string[]>(initialAddon ? [initialAddon] : []),
    [deliveryWindow, setDeliveryWindow] = useState(""),
    [otherDelivery, setOtherDelivery] = useState(""),
    [showAdvanced, setShowAdvanced] = useState(Boolean(initialAddon));
  const selectedCart = cartItems.map((item) => ({ ...item, track: tracks.find((track) => track.id === item.trackId) })).filter((item): item is CartLine & { track: Track } => !!item.track);
  const selectedTotal = selectedCart.reduce((sum, item) => sum + (getActiveTrackPrice(item.track.priceSAR, item.track.discountPriceSAR) ?? 0) * item.quantity, 0);
  const [saving, setSaving] = useState(false),
    [error, setError] = useState(""),
    [savedCode, setSavedCode] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const draftLoaded = useRef(false);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("layal-order-draft-v1");
      if (raw) {
        const draft = JSON.parse(raw) as Record<string, unknown>;
        if (typeof draft["name"] === "string") setName(draft["name"]);
        if (typeof draft["brideName"] === "string") setBrideName(draft["brideName"]);
        if (typeof draft["groomName"] === "string") setGroomName(draft["groomName"]);
        if (typeof draft["country"] === "string") setCountry(draft["country"]);
        if (typeof draft["occasion"] === "string") setOccasion(draft["occasion"]);
        if (typeof draft["date"] === "string") setDate(draft["date"]);
        if (typeof draft["details"] === "string") setDetails(draft["details"]);
        if (typeof draft["phone"] === "string") setPhone(draft["phone"]);
        if (typeof draft["ver"] === "string") setVer(draft["ver"]);
        if (typeof draft["deliveryWindow"] === "string") setDeliveryWindow(draft["deliveryWindow"]);
        if (typeof draft["otherDelivery"] === "string") setOtherDelivery(draft["otherDelivery"]);
        if (typeof draft["executionMode"] === "string") setExecutionMode(draft["executionMode"] as typeof executionMode);
        if (typeof draft["type"] === "string") setType(draft["type"] as WorkTypeOption);
        if (Array.isArray(draft["adds"])) setAdds(draft["adds"].filter((value): value is string => typeof value === "string"));
        if (typeof draft["showAdvanced"] === "boolean") setShowAdvanced(draft["showAdvanced"]);
      }
    } catch { /* ignore an invalid local draft */ }
    draftLoaded.current = true;
  }, []);
  useEffect(() => {
    if (!draftLoaded.current) return;
    sessionStorage.setItem("layal-order-draft-v1", JSON.stringify({name,brideName,groomName,country,executionMode,type,occasion,date,details,phone,ver,adds,deliveryWindow,otherDelivery,showAdvanced}));
  }, [name,brideName,groomName,country,executionMode,type,occasion,date,details,phone,ver,adds,deliveryWindow,otherDelivery,showAdvanced]);
  const send = async () => {
    if (saving) return;
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors["name"] = "يرجى إدخال اسمك.";
    if (!brideName.trim()) nextErrors["brideName"] = "يرجى إدخال اسم العروس.";
    if (!groomName.trim()) nextErrors["groomName"] = "يرجى إدخال اسم المعرس.";
    if (!country) nextErrors["country"] = "يرجى اختيار الدولة.";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      window.requestAnimationFrame(() => document.querySelector<HTMLInputElement>("[name='customerName']")?.focus());
      return;
    }
    setSaving(true);
    setError("");
    const whatsappWindow = window.open("about:blank", "_blank");
    if (whatsappWindow) whatsappWindow.opener = null;
    let orderCode = "";
    let savedItems: { title: string; quantity: number; unitPrice: number; lineTotal: number }[] = [];
    let savedTotal = 0;
    const realCartItems = cartItems.filter((item) => !item.trackId.startsWith("demo-"));
    const demoCartDetails = selectedCart
      .filter(({ track }) => track.id.startsWith("demo-"))
      .map(({ track, quantity }) => {
        const unit = getActiveTrackPrice(track.priceSAR, track.discountPriceSAR) ?? 0;
        return `• ${track.title} — ${quantity} × ${unit.toLocaleString("en-US")} ر.س`;
      })
      .join("\n");
    const combinedDetails = [`موعد التسليم المطلوب: ${deliveryWindow === "أخرى" ? otherDelivery : deliveryWindow}`, details, demoCartDetails ? `أعمال مختارة (معاينة):\n${demoCartDetails}` : ""]
      .filter(Boolean)
      .join("\n");
    try {
      const savedOrder = await saveOrder({
        data: {
          name: name.trim(),
          brideName: brideName.trim(),
          groomName: groomName.trim(),
          country,
          executionMode,
          workType: type,
          occasion,
          eventDate: date || null,
          details: combinedDetails,
          version: ver,
          addons: adds,
          reference: preset,
          phone: phone.trim(),
          website,
          items: realCartItems,
        },
      });
      orderCode = savedOrder.orderNumber;
      savedItems = savedOrder.items;
      savedTotal = savedOrder.totalAmount;
    } catch {
      if (selectedCart.some(({ track }) => track.id.startsWith("demo-"))) {
        orderCode = "DEMO-PREVIEW";
        savedItems = selectedCart.map(({ track, quantity }) => {
          const unitPrice = getActiveTrackPrice(track.priceSAR, track.discountPriceSAR) ?? 0;
          return { title: track.title, quantity, unitPrice, lineTotal: unitPrice * quantity };
        });
        savedTotal = selectedTotal;
      } else {
        whatsappWindow?.close();
        setSaving(false);
        setError("تعذر حفظ الطلب الآن. لم يتم فتح واتساب، حاول مرة أخرى.");
        return;
      }
    }
    const itemLines = savedItems.map((item) => `• ${item.title} — ${item.quantity} × ${item.unitPrice.toLocaleString("en-US")} ر.س = ${(item.unitPrice * item.quantity).toLocaleString("en-US")} ر.س`).join("\n");
    const msg = `طلب جديد من موقع استوديو ليل الأمسيات\nرقم الطلب: ${orderCode}\nالاسم: ${name}\nالعروس: ${brideName}\nالمعرس: ${groomName}\nالدولة: ${country}\nطريقة التنفيذ: ${executionMode}\nالجوال: ${phone || "غير محدد"}\n${savedItems.length ? `الأعمال المختارة:\n${itemLines}\nالإجمالي: ${savedTotal.toLocaleString("en-US")} ر.س\n` : ""}نوع العمل: ${type}\nالمناسبة: ${occasion}\nالتاريخ: ${date || "غير محدد"}\nموعد التسليم: ${deliveryWindow === "أخرى" ? otherDelivery : deliveryWindow || "غير محدد"}\nالنسخة: ${ver}\nالإضافات: ${adds.join("، ") || "لا يوجد"}\nالتفاصيل: ${details}`;
    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
    if (whatsappWindow) whatsappWindow.location.href = whatsappUrl;
    else window.location.assign(whatsappUrl);
    setSavedCode(orderCode);
    sessionStorage.removeItem("layal-order-draft-v1");
    if (cartItems.length) clearCart?.();
    setSaving(false);
  };
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && close()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay" />
        <DialogPrimitive.Content className="modal dialog-content" aria-describedby="request-modal-description">
        <button className="close" onClick={close} aria-label="إغلاق نموذج الطلب">
          <X />
        </button>
        <DialogPrimitive.Title className="eyebrow"><i /> طلب مخصص</DialogPrimitive.Title>
        <h2>لنبدأ حكايتكم.</h2>
        <p id="request-modal-description" className="intro">كلما كانت التفاصيل أوضح، اقتربنا أكثر من العمل الذي تتخيلونه.</p>
        {selectedCart.length > 0 && (
          <div className="checkout-summary">
            <b>الأعمال في طلبكم</b>
            {selectedCart.map(({ track, quantity }) => <div key={track.id}><span>{track.title} × {quantity}</span><strong>{((getActiveTrackPrice(track.priceSAR, track.discountPriceSAR) ?? 0) * quantity).toLocaleString("en-US")} ر.س</strong></div>)}
            <div className="checkout-total"><span>الإجمالي</span><strong>{selectedTotal.toLocaleString("en-US")} ر.س</strong></div>
          </div>
        )}
        <div className="request-step-indicator"><span className="active">بيانات الطلب</span><small>نموذج واحد مختصر — التفاصيل الإضافية اختيارية</small></div>
        <div className="form">
          <label className="website-field" aria-hidden="true">
            Website
            <input
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </label>
          <>
          <label>
            الاسم
            <input name="customerName" autoComplete="name" required aria-invalid={!!fieldErrors["name"]} aria-describedby={fieldErrors["name"] ? "customer-name-error" : undefined} value={name} onChange={(e) => {setName(e.target.value);setFieldErrors((old) => ({...old,name:""}));}} placeholder="اسمك الكريم" />
            {fieldErrors["name"] && <small id="customer-name-error" className="field-error">{fieldErrors["name"]}</small>}
          </label>
          <label>
            اسم العروس
            <input required aria-invalid={!!fieldErrors["brideName"]} aria-describedby={fieldErrors["brideName"] ? "bride-name-error" : undefined} value={brideName} onChange={(e) => {setBrideName(e.target.value);setFieldErrors((old) => ({...old,brideName:""}));}} placeholder="اسم العروس" />
            {fieldErrors["brideName"] && <small id="bride-name-error" className="field-error">{fieldErrors["brideName"]}</small>}
          </label>
          <label>
            اسم المعرس
            <input required aria-invalid={!!fieldErrors["groomName"]} aria-describedby={fieldErrors["groomName"] ? "groom-name-error" : undefined} value={groomName} onChange={(e) => {setGroomName(e.target.value);setFieldErrors((old) => ({...old,groomName:""}));}} placeholder="اسم المعرس" />
            {fieldErrors["groomName"] && <small id="groom-name-error" className="field-error">{fieldErrors["groomName"]}</small>}
          </label>

          </>
          <div className="wide delivery-window-field">
            <span className="form-field-title">موعد التسليم المطلوب <b>*</b></span>
            <div className="delivery-options delivery-options-grid">
              {["من 3 أيام إلى أسبوع", "من 10 إلى 15 يومًا", "مستعجل", "أخرى"].map((option) => (
                <button key={option} type="button" className={deliveryWindow === option ? "delivery-opt-btn active" : "delivery-opt-btn"} aria-pressed={deliveryWindow === option} onClick={() => setDeliveryWindow(option)}>{option}</button>
              ))}
            </div>
            {deliveryWindow === "أخرى" && <input className="other-delivery-input" value={otherDelivery} onChange={(event) => setOtherDelivery(event.target.value)} placeholder="اكتب موعد التسليم المناسب" aria-label="موعد تسليم آخر" />}
          </div>
          <button
            type="button"
            className="advanced-toggle-btn"
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((v) => !v)}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
              <SlidersHorizontal size={15} /> خيارات متقدمة وإضافات (قصيدة، مونتاج، تفاصيل إضافية)
            </span>
            {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          {showAdvanced && (
            <>
          <div className="form-select-field">
            <span>الدولة</span>
            <LaylSelect
              ariaLabel="الدولة"
              value={country}
              placeholder="تحديد الدولة"
              onChange={(value) => {setCountry(value);setFieldErrors((old) => ({...old,country:""}));}}
              options={[
                { value: "السعودية", label: "السعودية" },
                { value: "الإمارات", label: "الإمارات" },
                { value: "الكويت", label: "الكويت" },
                { value: "قطر", label: "قطر" },
                { value: "عُمان", label: "عُمان" },
                { value: "البحرين", label: "البحرين" },
              ]}
            />
            {fieldErrors["country"] && <small className="field-error" role="alert">{fieldErrors["country"]}</small>}
          </div>
          <div className="form-select-field">
            <span>طريقة التنفيذ</span>
            <LaylSelect
              ariaLabel="طريقة التنفيذ"
              value={executionMode}
              onChange={(val) => setExecutionMode(val as typeof executionMode)}
              options={[
                { value: "تنفيذ حسب الطلب", label: "تنفيذ حسب الطلب" },
                { value: "جاهز مع تخصيص", label: "جاهز مع تخصيص" },
                { value: "استشارة قبل التنفيذ", label: "استشارة قبل التنفيذ" },
              ]}
            />
          </div>
          <div className="form-select-field">
            <span>نوع العمل</span>
            <LaylSelect
              ariaLabel="نوع العمل"
              value={type}
              onChange={(val) => setType(val as typeof type)}
              options={[
                { value: "زفة", label: "زفة" },
                { value: "زفة كورال", label: "زفة كورال" },
                { value: "زفة موسيقية", label: "زفة موسيقية" },
                { value: "زفة بدون موسيقى", label: "زفة بدون موسيقى" },
                { value: "معزوفة ناي وعود", label: "معزوفة ناي وعود" },
                { value: "شيلة", label: "شيلة" },
                { value: "إهداء صوتي", label: "إهداء صوتي" },
                { value: "موسيقى خاصة", label: "موسيقى خاصة" },
              ]}
            />
          </div>
          <label>
            المناسبة
            <input
              value={occasion}
              onChange={(e) => setOccasion(e.target.value)}
              placeholder="مثلاً: زفاف"
            />
          </label>
          <label>
            تاريخ المناسبة
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            رقم الجوال (اختياري)
            <input
              dir="ltr"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="05xxxxxxxx"
            />
          </label>
          <div className="form-select-field">
            <span>النسخة الصوتية</span>
            <LaylSelect
              ariaLabel="النسخة الصوتية (اختياري)"
              value={ver}
              placeholder="اختر النسخة الصوتية (اختياري)"
              onChange={setVer}
              options={[
                ...Object.values(VL).map((l) => ({ value: l, label: l })),
                { value: "نسختان معاً", label: "نسختان معاً" },
              ]}
            />
          </div>

          {showAdvanced && (
            <>
              <div className="wide adds">
                {ADDS.map((a) => (
                  <button
                    type="button"
                    key={a}
                    className={adds.includes(a) ? "tab active" : "tab"}
                    onClick={() =>
                      setAdds((o) => (o.includes(a) ? o.filter((x) => x !== a) : [...o, a]))
                    }
                  >
                    {a}
                  </button>
                ))}
              </div>
              <label className="wide">
                التفاصيل
                <textarea
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="الأسماء، الأسلوب، المدة المطلوبة، الإيقاع، وأي تفاصيل تحب إضافتها..."
                />
              </label>
              <small className="request-note-guidance">تُنفّذ الملاحظات والطلبات الإضافية حسب الإمكانية، وسيتم تأكيدها معكم قبل التنفيذ.</small>
            </>
          )}
            </>
          )}
        </div>
        <button className="gold-btn submit" disabled={saving || !!savedCode || !deliveryWindow || (deliveryWindow === "أخرى" && !otherDelivery.trim())} onClick={() => void send()}>
          {saving ? "جارٍ حفظ الطلب..." : savedCode ? "تم حفظ الطلب" : "إرسال الطلب عبر واتساب"} <MessageCircle />
        </button>
        {savedCode && (
          <div className="order-confirmation" role="status">
            <CheckCircle2 size={18} />
            <span>
              تم حفظ طلبكم برقم <bdi dir="ltr">{savedCode}</bdi>، وتم تجهيز رسالة واتساب.
            </span>
          </div>
        )}
        {error && (
          <small className="form-error" role="alert">
            {error}
          </small>
        )}
        <small className="note">
          سيُحفظ الطلب أولًا مع تفاصيل الأعمال وأسعارها، ثم يفتح واتساب برسالة جاهزة لمراجعتها وإرسالها.
        </small>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
function Reviews() {
  const fetchReviews = useServerFn(listTestimonials);
  const { data: reviews = [], isLoading } = useQuery({
    queryKey: ["public-testimonials"],
    queryFn: () => fetchReviews(),
    staleTime: 5 * 60 * 1000,
  });
  if (isLoading || reviews.length === 0) return null;
  return (
    <section className="section testimonials motion-reveal" aria-labelledby="testimonials-title" data-reveal>
      <div className="section-head">
        <div>
          <div className="eyebrow"><i /> تجارب العملاء</div>
          <h2 id="testimonials-title">كلمات <em>تبقى</em></h2>
        </div>
        <p>آراء اختار أصحابها مشاركتها بعد تجربتهم مع استوديو ليل الأمسيات.</p>
      </div>
      <div className="testimonial-grid">
        {reviews.map((review) => (
          <article className="testimonial-card" key={review.id}>
            <span className="testimonial-quote" aria-hidden="true">“</span>
            <p>{review.body}</p>
            <div>
              <strong>{review.name}</strong>
              {review.city && <small>{review.city}</small>}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
