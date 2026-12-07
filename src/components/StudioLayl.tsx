import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listTracks, listTestimonials, listHeroSlides, recommendTracks, submitOrder, incrementTrackPlay, refreshTrackAudio } from "@/lib/studio.functions";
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
  Wand2,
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
} from "lucide-react";
type Track = PublicTrack;
type CartLine = { trackId: string; quantity: number };

function TrackPrice({ track, compact = false }: { track: Pick<Track, "priceSAR" | "discountPriceSAR">; compact?: boolean }) {
  const activePrice = getActiveTrackPrice(track.priceSAR, track.discountPriceSAR);
  const discountPercent = getTrackDiscountPercent(track.priceSAR, track.discountPriceSAR);
  return (
    <div className={compact ? "track-price-line compact" : "track-price-line"}>
      {activePrice === null ? (
        <strong className="track-price-current">السعر غير محدد</strong>
      ) : (
        <>
          <strong className="track-price-current">{activePrice.toLocaleString("ar-SA")} ر.س</strong>
          {discountPercent > 0 && track.priceSAR !== null && (
            <>
              <s className="track-price-old">{track.priceSAR.toLocaleString("ar-SA")} ر.س</s>
              <span className="discount-pill">خصم {discountPercent}%</span>
            </>
          )}
        </>
      )}
    </div>
  );
}
const NEWDESIGN_HERO_IMAGES = [
  "https://raw.githubusercontent.com/7thramzy/Newdesign/main/layl-homepage-preview-settings-approved%20(1)/layl-homepage-preview/assets/banner-main.jpg",
  "https://raw.githubusercontent.com/7thramzy/Newdesign/main/layl-homepage-preview-settings-approved%20(1)/layl-homepage-preview/assets/banner-dark.jpg",
  "https://raw.githubusercontent.com/7thramzy/Newdesign/main/layl-homepage-preview-settings-approved%20(1)/layl-homepage-preview/assets/banner-alt.jpg",
  "https://raw.githubusercontent.com/7thramzy/Newdesign/main/layl-homepage-preview-settings-approved%20(1)/layl-homepage-preview/assets/banner-studio.jpg",
];
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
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
  if (/ترحيب|عرضة|فخر|حماس|شيلة/i.test(text)) return "حماسي";
  if (/فخم|مهابة|ملكة|كوشة/i.test(text)) return "فخم";
  if (/هادئ|تحرس|رقيق|ناعم/i.test(text)) return "هادئ";
  if (/عاطف|ذكرى|إهداء|حب/i.test(text)) return "عاطفي";
  return "ترحيبي";
};
const greeting = () => {
  const h = new Date().getHours();
  return h < 12
    ? "صباح يحمل لكم بداية جميلة"
    : h < 17
      ? "مساء يليق بتفاصيلكم"
      : "ليلتكم أجمل مع استوديو ليال";
};
type HeroSlideView = PublicHeroSlide & { targetCategoryName?: string };

const HERO_FALLBACK: HeroSlideView[] = [
  {
    id: "fallback-wedding",
    kicker: "زفات الزواج",
    title: "لحظتكم تستحق صوتًا لا يُنسى.",
    body: "نصنع زفات تحمل أسماءكم وتفاصيل مناسبتكم، لتبقى أجمل لحظاتكم حاضرة في الذاكرة.",
    ctaLabel: "اكتشف زفات الزواج",
    ctaAction: "category",
    targetCategoryId: null,
    targetCategoryName: "زفات عرايس",
    imageUrl: null,
    previewTrackId: null,
    sortOrder: 10,
  },
  {
    id: "fallback-sheilat",
    kicker: "شيلات ومناسبات",
    title: "لكل إنجاز نغمة تليق به.",
    body: "شيلات بصوت الفخر، وكلمات تصنع للحظة حضورًا يليق بصاحبها.",
    ctaLabel: "استكشف الشيلات",
    ctaAction: "category",
    targetCategoryId: null,
    targetCategoryName: "شيلات",
    imageUrl: null,
    previewTrackId: null,
    sortOrder: 20,
  },
  {
    id: "fallback-custom",
    kicker: "عمل يحمل اسمكم",
    title: "حكاية صوتية لا تشبه غيرها.",
    body: "من أول فكرة إلى آخر تفصيلة، نصنع العمل حول مناسبتكم وما تحبون أن يبقى منها.",
    ctaLabel: "ابدأ طلبك الخاص",
    ctaAction: "request",
    targetCategoryId: null,
    imageUrl: null,
    previewTrackId: null,
    sortOrder: 30,
  },
];
export default function App({ initialCategory }: { initialCategory?: string } = {}) {
  const [theme, setTheme] = useState<"dark" | "light">(
    () =>
      (typeof window !== "undefined"
        ? (localStorage.getItem("layl-theme-v2") as "dark" | "light")
        : null) || "light",
  );
  const fetchTracks = useServerFn(listTracks);
  const recordTrackPlay = useServerFn(incrementTrackPlay);
  const refreshAudio = useServerFn(refreshTrackAudio);
  const queryClient = useQueryClient();
  const { data: tracks = [], isLoading: loadingTracks } = useQuery({
    queryKey: ["tracks"],
    queryFn: () => fetchTracks(),
  });
  const { data: categories = [] } = useQuery<PublicCategory[]>({queryKey:["categories"],queryFn:()=>listCategories()});
  const { data: fetchedHeroSlides = [] } = useQuery<PublicHeroSlide[]>({
    queryKey: ["hero-slides"],
    queryFn: () => listHeroSlides(),
    staleTime: 5 * 60 * 1000,
  });
  const heroSlides: HeroSlideView[] = fetchedHeroSlides.length ? fetchedHeroSlides : HERO_FALLBACK;
  const [favorites, setFavorites] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem("layl-favorites") || "[]");
    } catch {
      return [];
    }
  });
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
  const [cart, setCart] = useState<CartLine[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = JSON.parse(localStorage.getItem("layl-cart") || "[]");
      return Array.isArray(saved) ? saved.filter((item) => typeof item.trackId === "string" && Number.isInteger(item.quantity) && item.quantity > 0) : [];
    } catch { return []; }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [heroSlide, setHeroSlide] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const audio = useRef<HTMLAudioElement>(null),
    deep = useRef(false),
    countedPlays = useRef(new Set<string>());
  useEffect(() => {
    document.documentElement.dataset["theme"] = theme;
    localStorage.setItem("layl-theme-v2", theme);
  }, [theme]);
  useEffect(() => localStorage.setItem("layl-favorites", JSON.stringify(favorites)), [favorites]);
  useEffect(() => localStorage.setItem("layl-cart", JSON.stringify(cart)), [cart]);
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
    if (!t.hasAudioPreview || !audio.current) {
      setDock(null);
      if (!t.hasAudioPreview && t.youtubeUrl) {
        window.open(t.youtubeUrl, "_blank", "noopener,noreferrer");
        notify("فتحنا معاينة العمل على يوتيوب.");
        return;
      }
      notify("المعاينة الصوتية غير متاحة لهذا العمل حاليًا.");
      return;
    }
    setDock(t.id);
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
  const order = (t?: Track) => {
    setPreset(t ? t.title : "");
    setRequest(true);
  };
  const activeHeroIndex = Math.min(heroSlide, heroSlides.length - 1);
  const activeHeroSlide = heroSlides[activeHeroIndex] ?? HERO_FALLBACK[0]!;
  const activeHeroCategory =
    categories.find((item) => item.id === activeHeroSlide.targetCategoryId) ??
    categories.find((item) => item.name === activeHeroSlide.targetCategoryName);
  const activeHeroTrack =
    tracks.find((item) => item.id === activeHeroSlide.previewTrackId) ??
    (activeHeroCategory ? tracks.find((item) => item.category === activeHeroCategory.name) : undefined) ??
    tracks.find((item) => item.featured);
  const heroImage =
    activeHeroSlide.imageUrl ||
    activeHeroTrack?.coverImageUrl ||
    activeHeroCategory?.coverImageUrl ||
    NEWDESIGN_HERO_IMAGES[activeHeroIndex % NEWDESIGN_HERO_IMAGES.length] ||
    "/banner-hero.webp";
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
      <div className="newdesign-announcement">
        <span>زفات خاصة لكل عرايس الخليج</span>
        <a href="https://wa.me/966505174857" target="_blank" rel="noopener noreferrer">
          الطلب عبر واتساب <MessageCircle size={13} />
        </a>
      </div>
      <header className="top">
        <a className="brand" href={initialCategory ? "/" : "#home"}>
          <img
            className="brand-logo"
            src="/logo.webp"
            alt="شعار استوديو ليال"
            width={44}
            height={44}
          />
          <span>
            <b>استوديو ليال</b>
            <small>زفات وشيلات</small>
          </span>
        </a>
        <nav className={menu ? "nav open" : "nav"}>
          <a href={initialCategory ? "/" : "#home"} onClick={() => setMenu(false)}>
            الرئيسية
          </a>
          <a href="#library" onClick={() => setMenu(false)}>
            الأعمال
          </a>
          {categories.slice(0, 4).map((item) => (
            <a
              href="#library"
              key={item.id}
              onClick={() => {
                setCategory(item.name);
                setOnlyFav(false);
                setOnlyDiscounts(false);
                setMenu(false);
              }}
            >
              {item.name}
            </a>
          ))}
          <a href={initialCategory ? "/#about" : "#about"} onClick={() => setMenu(false)}>
            عن الاستوديو
          </a>
          <a href={initialCategory ? "/#contact" : "#contact"} onClick={() => setMenu(false)}>
            تواصل
          </a>
          <button
            className="nav-cta"
            onClick={() => {
              setRequest(true);
              setMenu(false);
            }}
          >
            اطلب زفتك <ArrowUpLeft size={15} />
          </button>
        </nav>
        <div className="top-actions">
          <button className="icon-btn cart-trigger" onClick={() => setCartOpen(true)} aria-label={`سلة الطلبات، ${cartCount} قطعة`}>
            <ShoppingCart size={19} />
            {cartCount > 0 && <span className="cart-count">{cartCount}</span>}
          </button>
          <button
            className="icon-btn"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="تبديل المظهر"
          >
            {theme === "dark" ? <Sun /> : <Moon />}
          </button>
          <button className="icon-btn mobile" onClick={() => setMenu(!menu)} aria-label="القائمة">
            {menu ? <X /> : <Menu />}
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
          aria-label="واجهة استوديو ليال"
        >
          <div className="hero-cinematic-backdrop" aria-hidden="true">
            <img
              key={activeHeroSlide.id}
              src={heroImage}
              alt=""
              fetchPriority={activeHeroIndex === 0 ? "high" : "auto"}
              decoding="async"
            />
          </div>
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
                <img src="/logo.webp" alt="استوديو ليال" width={62} height={62} />
                <span>STUDIO LAYL</span>
                <small>YOUR MOMENT · OUR SOUND</small>
              </div>
              {activeHeroTrack ? (
                <div className="hero-audio-card">
                  <div className="hero-audio-art">
                    <img src={activeHeroTrack.coverImageUrl || heroImage} alt="" />
                    <button
                      type="button"
                      onClick={() => play(activeHeroTrack)}
                      aria-label={playing === activeHeroTrack.id ? "إيقاف المعاينة" : "تشغيل المعاينة"}
                    >
                      {playing === activeHeroTrack.id ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                    </button>
                  </div>
                  <div className="hero-audio-copy">
                    <span>مقطع مقترح من مكتبة ليال</span>
                    <strong>{activeHeroTrack.title}</strong>
                    <small>{activeHeroTrack.artist} · {activeHeroTrack.duration}</small>
                  </div>
                  <AudioLines className="hero-audio-wave" size={22} />
                </div>
              ) : (
                <a className="hero-audio-card hero-audio-empty" href="#library">
                  <AudioLines size={23} />
                  <span><strong>اكتشف مكتبة ليال</strong><small>استمع إلى نماذج من أعمالنا</small></span>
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
        <section className="newdesign-intro" aria-label="عن استوديو ليال">
          <div className="eyebrow">أهلاً بكم في عالم استوديو ليال</div>
          <h1>ليلتكم تستحق زفّة استثنائية</h1>
          <p>زفات خاصة تُنفّذ بأسمائكم وتفاصيل مناسبتكم، وأعذب الأصوات الخليجية، وأعمال صوتية تليق بأجمل لحظاتكم.</p>
          <div className="newdesign-intro-actions">
            <button type="button" onClick={() => document.getElementById("library")?.scrollIntoView({ behavior: "smooth" })}>اكتشفوا الأعمال</button>
            <button type="button" className="secondary" onClick={() => order()}>اطلبوا زفّتكم الخاصة</button>
          </div>
        </section>
        <section className="section category-showcase motion-reveal" aria-label="تصنيفات الاستوديو" data-reveal>
          <div className="section-head">
            <div><div className="eyebrow"><i /> اكتشف حسب المناسبة</div><h2>اختر <em>حكايتك</em></h2></div>
            <p>تصنيفات متنوعة، وكل قسم يأخذك مباشرة إلى الأعمال المناسبة له.</p>
          </div>
          <div className="category-cards">
            {categories.map((item,index)=>{
              const cover=item.coverImageUrl||tracks.find(track=>track.category===item.name&&track.coverImageUrl)?.coverImageUrl;
              return <button className="category-card" key={item.id} onClick={()=>window.location.assign(`/category/${encodeURIComponent(item.slug)}`)}>
                {cover&&<img src={cover} alt="" loading="lazy"/>}
                <span className="category-card-mark">{["♡","♫","♪","✦"][index%4]}</span>
                <span className="category-card-copy"><b>{item.name}</b><small>{item.subtitle||"اكتشف الأعمال المتاحة في هذا القسم"}</small></span>
                <span className="category-card-arrow"><ArrowUpLeft size={18}/></span>
              </button>;
            })}
            {!categories.length&&<p className="admin-empty">ستظهر التصنيفات هنا عند إضافتها من لوحة الإدارة.</p>}
          </div>
        </section>
        {tracks.length > 0 && (
          <section className="section best-sellers motion-reveal" aria-label="الأعمال المميزة" data-reveal>
            <div className="section-head">
              <div><div className="eyebrow"><i /> اختيارات ليال</div><h2>الأعمال <em>الأكثر تميزًا</em></h2></div>
              <p>مجموعة مختارة من الأعمال التي تستحق أن تكون ضمن اختياراتكم.</p>
            </div>
            <div className="best-seller-track">
              {[...tracks].sort((a, b) => Number(b.featured) - Number(a.featured) || b.plays - a.plays).slice(0, 8).map((track) => (
                <article className="best-seller-card" key={track.id}>
                  <button className="best-seller-art" onClick={() => setDetailsFor(track)} aria-label={`تفاصيل ${track.title}`}>
                    {track.coverImageUrl ? <img src={track.coverImageUrl} alt="" loading="lazy" /> : <AudioLines size={30} />}
                    <span><Play size={14} fill="currentColor" /></span>
                  </button>
                  <b>{track.title}</b>
                  <small>{track.category}</small>
                  <TrackPrice track={track} compact />
                  <button className="listen" onClick={() => addToCart(track)} disabled={getActiveTrackPrice(track.priceSAR, track.discountPriceSAR) === null}><ShoppingCart size={13}/> أضف للسلة</button>
                </article>
              ))}
            </div>
          </section>
        )}
        <Recommender tracks={tracks} play={play} playing={playing} />
        </>}
        <section className="section motion-reveal" id="library" data-reveal>
          <div className="section-head parallax-target" data-parallax="0.035">
            <div>
              <div className="eyebrow">
                <i /> {initialCategory ? "القسم المختار" : "مكتبة الاستوديو"}
              </div>
              <h2>
                {initialCategory ? <> {initialCategory} <em>استوديو ليال</em></> : <>أعمال تلامس <em>الإحساس</em></>}
              </h2>
            </div>
            <p>{initialCategory ? "تصفح الأعمال المتاحة في هذا القسم، استمع إلى المعاينات وأضف اختياراتك إلى السلة." : "استكشف نماذج من أعمالنا، واختر الإحساس الأقرب إلى لحظتك."}</p>
          </div>
          {discountedTracks.length > 0 && (
            <aside className="discount-announcement" aria-label="عروض وخصومات حالية">
              <div className="discount-announcement-icon"><Sparkles size={21} /></div>
              <div className="discount-announcement-copy">
                <strong>عروض وخصومات استوديو ليال</strong>
                <span>خصومات فعلية على {discountedTracks.length.toLocaleString("ar-SA")} من الأعمال المختارة. اطّلع على السعر قبل وبعد التخفيض.</span>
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
              <label className="search">
                <Search size={16} />
                <input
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
          <div className="smart-filters" aria-label="مرشحات إضافية">
            <label>
              الإحساس
              <select value={moodFilter} onChange={(e) => setMoodFilter(e.target.value)}>
                {MOODS.map((mood) => (
                  <option key={mood}>{mood}</option>
                ))}
              </select>
            </label>
            <label>
              الفنان
              <select value={artistFilter} onChange={(e) => setArtistFilter(e.target.value)}>
                {artists.map((artist) => (
                  <option key={artist}>{artist}</option>
                ))}
              </select>
            </label>
            <label>
              ترتيب
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="featured">اختيار الاستوديو</option>
                <option value="newest">الأحدث</option>
                <option value="plays">الأكثر استماعًا</option>
                <option value="title">أبجديًا</option>
              </select>
            </label>
          </div>
          <div className="cards motion-stagger">
            {visible.map((t, i) => (
              <article className="track motion-item" id={"w-" + t.id} key={t.id}>
                <div className="cover">
                  {t.coverImageUrl && <img className="track-cover-image" src={t.coverImageUrl} alt={t.title} loading="lazy" />}
                  <div className="wave" aria-hidden="true">
                    {Array.from({ length: 19 }, (_, n) => <i key={n} />)}
                  </div>
                  <span className="num">{String(i + 1).padStart(2, "0")}</span>
                  <button className="play" onClick={() => play(t)} aria-label={playing === t.id ? "إيقاف المعاينة" : "تشغيل المعاينة"}>
                    {playing === t.id ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
                  </button>
                  <button
                    className={favorites.includes(t.id) ? "heart liked" : "heart"}
                    onClick={() => setFavorites((old) => old.includes(t.id) ? old.filter((x) => x !== t.id) : [...old, t.id])}
                    aria-label={favorites.includes(t.id) ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}
                  >
                    <Heart size={16} fill={favorites.includes(t.id) ? "currentColor" : "none"} />
                  </button>
                  {t.featured && <span className="featured">اختيار الاستوديو</span>}
                </div>
                <div className="track-info">
                  <div className="track-meta">
                    <span>{t.category}</span>
                    <span><Clock3 size={12} /> {t.duration}</span>
                  </div>
                  <h3>{t.title}</h3>
                  <p className="track-description">{t.description || t.artist}</p>
                  <div className="vtags">
                    {t.versions.map((v) => <span key={v}>{VL[v]}</span>)}
                  </div>
                  <div className="track-card-footer">
                    <TrackPrice track={t} />
                    <div className="track-actions">
                      <button className="listen" onClick={() => setDetailsFor(t)}>
                        <Music2 size={13} /> التفاصيل
                      </button>
                      <button
                        className="gold-btn cart-add"
                        onClick={() => addToCart(t)}
                        disabled={getActiveTrackPrice(t.priceSAR, t.discountPriceSAR) === null}
                        title={getActiveTrackPrice(t.priceSAR, t.discountPriceSAR) === null ? "السعر غير محدد بعد" : "إضافة إلى السلة"}
                      >
                        <ShoppingCart size={14} /> أضف للسلة
                      </button>
                    </div>
                  </div>
                </div>
              </article>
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
          <div className="library-foot">
            <span>نعمل على إضافة المزيد من الحكايات الصوتية</span>
            <span>{visible.length} أعمال معروضة</span>
          </div>
        </section>
        {!initialCategory && <>
        <section className="quote motion-reveal" id="about" data-reveal>
          <div>“</div>
          <p className="parallax-target" data-parallax="0.055">
            ليست مجرد زفة؛ إنها نغمة تبقى
            <br />
            كلما عادت الذاكرة إلى تلك الليلة.
          </p>
          <small>استوديو ليال — نصنع صوت لحظتكم</small>
        </section>
        <section className="custom motion-reveal" data-reveal>
          <div className="custom-icon parallax-target" data-parallax="0.04">
            <AudioLines />
          </div>
          <div>
            <div className="eyebrow">
              <i /> عمل يحمل اسمكم
            </div>
            <h2>حكايتكم لا تشبه غيرها.</h2>
            <p>أخبرونا بالتفاصيل، ونبدأ معكم بصناعة عمل صوتي يليق بالمناسبة.</p>
          </div>
          <button className="gold-btn" onClick={() => setRequest(true)}>
            ابدأ طلبك الآن <ArrowUpLeft />
          </button>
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
              alt="شعار استوديو ليال"
              width={44}
              height={44}
            />
            <span>
              <b>استوديو ليال</b>
              <small>زفات وشيلات</small>
            </span>
          </a>
          <div className="footer-intro">
            <b>نصنع صوت لحظتكم.</b>
            <span>تواصلوا معنا مباشرة عبر القناة الأنسب لكم.</span>
          </div>
          <div className="footer-links">
            <a href="#library">الأعمال</a>
            <a href="#about">من نحن</a>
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
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} استوديو ليال. جميع الحقوق محفوظة.</span>
          <span>صوت يليق ببداية الحكاية.</span>
        </div>
      </footer>
      {cur && (
        <div className={dockExpanded ? "dock expanded" : "dock compact"}>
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
          <button className="icon-btn" onClick={() => step(-1)} aria-label="السابق">
            <SkipForward />
          </button>
          <button className="gold-btn" onClick={() => play(cur)} aria-label="تشغيل أو إيقاف">
            {playing === cur.id ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button className="icon-btn" onClick={() => step(1)} aria-label="التالي">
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
      {detailsFor && (
        <TrackDetailsModal
          track={detailsFor}
          playing={playing === detailsFor.id}
          play={() => play(detailsFor)}
          order={() => order(detailsFor)}
          share={() => void share(detailsFor)}
          close={() => setDetailsFor(null)}
        />
      )}
      {request && <RequestModal preset={preset} close={() => setRequest(false)} cartItems={cart} tracks={tracks} clearCart={() => setCart([])} />}
      {cartOpen && (
        <div className="backdrop" onMouseDown={(event) => event.target === event.currentTarget && setCartOpen(false)}>
          <div className="modal cart-modal">
            <button className="close" onClick={() => setCartOpen(false)} aria-label="إغلاق السلة"><X /></button>
            <div className="eyebrow"><i /> سلة الطلبات</div>
            <h2>اختياراتكم في مكان واحد.</h2>
            {cartTracks.length === 0 ? <p className="intro">السلة فارغة حاليًا. أضيفوا الأعمال التي ترغبون بطلبها.</p> : (
              <>
                <div className="cart-lines">
                  {cartTracks.map(({ track, quantity }) => (
                    <div className="cart-line" key={track.id}>
                      <div className="cart-line-copy"><b>{track.title}</b><small>{track.category} · {(getActiveTrackPrice(track.priceSAR, track.discountPriceSAR) ?? 0).toLocaleString("ar-SA")} ر.س</small></div>
                      <div className="cart-quantity">
                        <button onClick={() => changeCartQuantity(track.id, -1)} aria-label="تقليل الكمية"><Minus size={14}/></button>
                        <b>{quantity}</b>
                        <button onClick={() => changeCartQuantity(track.id, 1)} aria-label="زيادة الكمية"><Plus size={14}/></button>
                      </div>
                      <strong>{((getActiveTrackPrice(track.priceSAR, track.discountPriceSAR) ?? 0) * quantity).toLocaleString("ar-SA")} ر.س</strong>
                      <button className="cart-remove" onClick={() => setCart((current) => current.filter((item) => item.trackId !== track.id))} aria-label="حذف من السلة"><Trash2 size={15}/></button>
                    </div>
                  ))}
                </div>
                <div className="cart-total"><span>الإجمالي</span><b>{cartTotal.toLocaleString("ar-SA")} ر.س</b></div>
                <button className="gold-btn submit" onClick={() => { setCartOpen(false); setPreset(""); setRequest(true); }}>إتمام الطلب عبر واتساب <MessageCircle /></button>
              </>
            )}
          </div>
        </div>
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
function TrackDetailsModal({
  track,
  playing,
  play,
  order,
  share,
  close,
}: {
  track: Track;
  playing: boolean;
  play: () => void;
  order: () => void;
  share: () => void;
  close: () => void;
}) {
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal track-details-modal">
        <button className="close" onClick={close} aria-label="إغلاق">
          <X />
        </button>
        <div className="eyebrow">
          <i /> تفاصيل العمل
        </div>
        <h2>{track.title}</h2>
        <p className="detail-artist">{track.artist}</p>
        <div className="detail-meta">
          <span>{track.category}</span>
          <span>{moodOf(track)}</span>
          <span>{track.duration}</span>
          <span>{track.plays} تشغيل</span>
        </div>
        <p className="intro">{track.description}</p>
        <TrackPrice track={track} />
        <div className="detail-versions">
          {track.versions.map((version) => (
            <span key={version}>{VL[version]}</span>
          ))}
        </div>
        <div className="detail-actions">
          <button className="gold-btn" onClick={play}>
            {playing ? <Pause size={15} /> : <Play size={15} />}
            {playing ? "إيقاف المعاينة" : "استمع إلى المعاينة"}
          </button>
          <button className="listen" onClick={share}>
            <Share2 size={14} /> مشاركة
          </button>
          <button className="listen" onClick={order}>
            <MessageCircle size={14} /> اطلبها باسمك
          </button>
          {track.youtubeUrl && (
            <a className="listen" href={track.youtubeUrl} target="_blank" rel="noopener noreferrer">
              <Youtube size={14} /> يوتيوب
            </a>
          )}
        </div>
        {track.lyrics && (
          <div className="detail-lyrics">
            <b>لمحة من الكلمات</b>
            <pre>{track.lyrics}</pre>
          </div>
        )}
        <small className="note">الأسعار المعروضة بالريال السعودي، ويُحفظ سعر كل عمل وقت إنشاء الطلب.</small>
      </div>
    </div>
  );
}
function RequestModal({ close, preset, cartItems = [], tracks = [], clearCart }: { close: () => void; preset: string; cartItems?: CartLine[]; tracks?: Track[]; clearCart?: () => void }) {
  const saveOrder = useServerFn(submitOrder);
  const [name, setName] = useState(""),
    [brideName, setBrideName] = useState(""),
    [groomName, setGroomName] = useState(""),
    [country, setCountry] = useState(""),
    [executionMode, setExecutionMode] = useState<"تنفيذ حسب الطلب" | "جاهز مع تخصيص" | "استشارة قبل التنفيذ">("تنفيذ حسب الطلب"),
    [type, setType] = useState<"زفة" | "زفة كورال" | "زفة موسيقية" | "زفة بدون موسيقى" | "معزوفة ناي وعود" | "شيلة" | "إهداء صوتي" | "موسيقى خاصة">("زفة"),
    [occasion, setOccasion] = useState(""),
    [date, setDate] = useState(""),
    [details, setDetails] = useState(preset ? "مرجع: " + preset : ""),
    [phone, setPhone] = useState(""),
    [website, setWebsite] = useState(""),
    [ver, setVer] = useState(VL["daf"] ?? "إيقاع ودف"),
    [adds, setAdds] = useState<string[]>([]);
  const selectedCart = cartItems.map((item) => ({ ...item, track: tracks.find((track) => track.id === item.trackId) })).filter((item): item is CartLine & { track: Track } => !!item.track);
  const selectedTotal = selectedCart.reduce((sum, item) => sum + (getActiveTrackPrice(item.track.priceSAR, item.track.discountPriceSAR) ?? 0) * item.quantity, 0);
  const [saving, setSaving] = useState(false),
    [error, setError] = useState(""),
    [savedCode, setSavedCode] = useState("");
  const send = async () => {
    if (!name.trim() || !brideName.trim() || !groomName.trim() || !country || saving) return;
    setSaving(true);
    setError("");
    const whatsappWindow = window.open("about:blank", "_blank");
    if (whatsappWindow) whatsappWindow.opener = null;
    let orderCode = "";
    let savedItems: { title: string; quantity: number; unitPrice: number; lineTotal: number }[] = [];
    let savedTotal = 0;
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
          details,
          version: ver,
          addons: adds,
          reference: preset,
          phone: phone.trim(),
          website,
          items: cartItems,
        },
      });
      orderCode = savedOrder.orderNumber;
      savedItems = savedOrder.items;
      savedTotal = savedOrder.totalAmount;
    } catch {
      whatsappWindow?.close();
      setSaving(false);
      setError("تعذر حفظ الطلب الآن. لم يتم فتح واتساب، حاول مرة أخرى.");
      return;
    }
    const itemLines = savedItems.map((item) => `• ${item.title} — ${item.quantity} × ${item.unitPrice.toLocaleString("ar-SA")} ر.س = ${(item.unitPrice * item.quantity).toLocaleString("ar-SA")} ر.س`).join("\n");
    const msg = `طلب جديد من موقع استوديو ليال\nرقم الطلب: ${orderCode}\nالاسم: ${name}\nالعروس: ${brideName}\nالمعرس: ${groomName}\nالدولة: ${country}\nطريقة التنفيذ: ${executionMode}\nالجوال: ${phone || "غير محدد"}\n${savedItems.length ? `الأعمال المختارة:\n${itemLines}\nالإجمالي: ${savedTotal.toLocaleString("ar-SA")} ر.س\n` : ""}نوع العمل: ${type}\nالمناسبة: ${occasion}\nالتاريخ: ${date || "غير محدد"}\nالنسخة: ${ver}\nالإضافات: ${adds.join("، ") || "لا يوجد"}\nالتفاصيل: ${details}`;
    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
    if (whatsappWindow) whatsappWindow.location.href = whatsappUrl;
    else window.location.assign(whatsappUrl);
    setSavedCode(orderCode);
    if (cartItems.length) clearCart?.();
    setSaving(false);
  };
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal">
        <button className="close" onClick={close}>
          <X />
        </button>
        <div className="eyebrow">
          <i /> طلب مخصص
        </div>
        <h2>لنبدأ حكايتكم.</h2>
        <p className="intro">كلما كانت التفاصيل أوضح، اقتربنا أكثر من العمل الذي تتخيلونه.</p>
        {selectedCart.length > 0 && (
          <div className="checkout-summary">
            <b>الأعمال في طلبكم</b>
            {selectedCart.map(({ track, quantity }) => <div key={track.id}><span>{track.title} × {quantity}</span><strong>{((getActiveTrackPrice(track.priceSAR, track.discountPriceSAR) ?? 0) * quantity).toLocaleString("ar-SA")} ر.س</strong></div>)}
            <div className="checkout-total"><span>الإجمالي</span><strong>{selectedTotal.toLocaleString("ar-SA")} ر.س</strong></div>
          </div>
        )}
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
          <label>
            الاسم
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="اسمك الكريم"
            />
          </label>
          <label>
            اسم العروس
            <input value={brideName} onChange={(e) => setBrideName(e.target.value)} placeholder="اسم العروس" />
          </label>
          <label>
            اسم المعرس
            <input value={groomName} onChange={(e) => setGroomName(e.target.value)} placeholder="اسم المعرس" />
          </label>
          <label>
            الدولة
            <select value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">اختاري الدولة</option>
              <option>السعودية</option><option>الإمارات</option><option>الكويت</option><option>قطر</option><option>عُمان</option><option>البحرين</option>
            </select>
          </label>
          <label>
            طريقة التنفيذ
            <select value={executionMode} onChange={(e) => setExecutionMode(e.target.value as typeof executionMode)}>
              <option>تنفيذ حسب الطلب</option><option>جاهز مع تخصيص</option><option>استشارة قبل التنفيذ</option>
            </select>
          </label>
          <label>
            نوع العمل
            <select value={type} onChange={(e) => setType(e.target.value as typeof type)}>
              <option>زفة</option>
              <option>زفة كورال</option>
              <option>زفة موسيقية</option>
              <option>زفة بدون موسيقى</option>
              <option>معزوفة ناي وعود</option>
              <option>شيلة</option>
              <option>إهداء صوتي</option>
              <option>موسيقى خاصة</option>
            </select>
          </label>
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
          <label>
            النسخة الصوتية
            <select value={ver} onChange={(e) => setVer(e.target.value)}>
              {Object.values(VL).map((l) => (
                <option key={l}>{l}</option>
              ))}
              <option>نسختان معاً</option>
            </select>
          </label>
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
              placeholder="الأسماء، الأسلوب، الإيقاع، وأي تفاصيل تحب إضافتها..."
            />
          </label>
        </div>
        <button
          className="gold-btn submit"
          disabled={!name.trim() || !brideName.trim() || !groomName.trim() || !country || saving || !!savedCode}
          onClick={() => void send()}
        >
          {saving ? "جارٍ حفظ الطلب..." : savedCode ? "تم حفظ الطلب" : "إرسال الطلب عبر واتساب"}{" "}
          <MessageCircle />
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
      </div>
    </div>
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
        <p>آراء اختار أصحابها مشاركتها بعد تجربتهم مع استوديو ليال.</p>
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
function Recommender({
  tracks,
  play,
  playing,
}: {
  tracks: Track[];
  play: (t: Track) => void;
  playing: string | null;
}) {
  const recommend = useServerFn(recommendTracks);
  const [mood, setMood] = useState(""),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState<{
      message: string;
      picks: { id: string; reason: string }[];
    } | null>(null),
    [error, setError] = useState("");
  const ask = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await recommend({ data: { mood } });
      if (r.error) setError(r.error);
      else setResult({ message: r.message, picks: r.picks });
    } catch {
      setError("تعذر الحصول على اقتراحات الآن، حاول مرة أخرى بعد قليل.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="section ai-match motion-reveal" id="match" data-reveal>
      <div className="section-head parallax-target" data-parallax="0.025">
        <div>
          <div className="eyebrow">
            <i /> مستشار ليل
          </div>
          <h2>
            صف لنا <em>لحظتك</em>
          </h2>
        </div>
        <p>اكتب المناسبة أو الإحساس الذي تتخيله، وسنقترح لك الأعمال الأقرب إليه.</p>
      </div>
      <div className="ai-box">
        <textarea
          value={mood}
          maxLength={500}
          onChange={(e) => setMood(e.target.value)}
          placeholder="مثلاً: دخول العروس بهدوء ورقي، أجواء عائلية دافئة..."
        />
        <button className="gold-btn" disabled={busy || mood.trim().length < 3} onClick={ask}>
          {busy ? "جارٍ الاختيار..." : "اقترح لي"} <Wand2 size={16} />
        </button>
      </div>
      {error && <p className="ai-error">{error}</p>}
      {result && (
        <div className="ai-results">
          {result.message && <p className="ai-message">{result.message}</p>}
          {result.picks.length === 0 && (
            <p className="ai-message">لم نجد عملاً مطابقاً، اطلب زفتك الخاصة.</p>
          )}
          {result.picks.map((p) => {
            const t = tracks.find((x) => x.id === p.id);
            if (!t) return null;
            return (
              <div className="ai-pick" key={p.id}>
                <button className="play" onClick={() => play(t)} aria-label="تشغيل">
                  {playing === t.id ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
                </button>
                <div>
                  <b>{t.title}</b> <small>{t.category}</small>
                  <span>{p.reason}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
