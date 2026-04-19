import { lazy, Suspense, useId, useMemo, useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  Menu,
  MoreHorizontal,
  Pencil,
  Plus,
  SquareArrowOutUpRight,
  Trash2,
  TreePine,
} from 'lucide-react';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { NewTreeDialog } from '@/components/new-tree-dialog';
import { RenameTreeDialog } from '@/components/rename-tree-dialog';
import { EmptyTreeState } from '@/components/empty-tree-state';
import { ActivityList, type ActivityEntry } from '@/components/activity-list';
import { meQuery } from '@/queries/me';
import {
  peopleQuery,
  treesQuery,
  useDeleteTree,
  userActivityQuery,
} from '@/queries/trees';
import { gedcomExportUrl } from '@/lib/sync';
import { cn } from '@/lib/utils';

const HeroFlow = lazy(() => import('@/components/landing/hero-flow'));
const ShowcaseLerret = lazy(() => import('@/components/landing/showcase-lerret'));

export const Route = createFileRoute('/')({
  component: IndexPage,
});

function IndexPage() {
  const me = useQuery(meQuery);
  if (me.isLoading) return null;
  if (!me.data) return <LandingPage />;
  return <HomePage />;
}

function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <Hero />
      <ShowcaseSection />
      <EpigraphSection />
      <ViewsSection />
      <FormatSharingSection />
      <StepsSection />
      <TestimonialsSection />
      <PricingSection />
      <FaqSection />
      <FinalCtaSection />
      <SiteFooter />
    </div>
  );
}

const NAV_ITEMS: { href: string; label: string }[] = [
  { href: '#funksjoner', label: 'Funksjoner' },
  { href: '#visninger', label: 'Visninger' },
  { href: '#historie', label: 'Vår historie' },
  { href: '#priser', label: 'Priser' },
  { href: '#sporsmal', label: 'Spørsmål' },
];

function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-6 px-6 py-4 sm:px-10">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex size-7 items-center justify-center rounded-sm bg-primary/10 text-primary">
            <TreePine className="size-3.5" />
          </div>
          <span className="font-serif text-base tracking-tight">Røtter</span>
        </Link>
        <nav className="hidden items-center gap-7 lg:flex">
          {NAV_ITEMS.map((item) => (
            <NavAnchor key={item.href} href={item.href}>
              {item.label}
            </NavAnchor>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <Link
            to="/login"
            className="hidden h-10 items-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline-flex sm:px-4"
          >
            Logg inn
          </Link>
          <Link
            to="/signup"
            className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            Start gratis
            <ArrowRight className="size-3.5" />
          </Link>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}

function MobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Åpne meny"
          className="inline-flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar hover:text-foreground lg:hidden"
        >
          <Menu className="size-5" />
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-[80%] max-w-sm flex-col gap-8 sm:w-[360px]">
        <SheetTitle asChild>
          <Link
            to="/"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5"
          >
            <div className="flex size-7 items-center justify-center rounded-sm bg-primary/10 text-primary">
              <TreePine className="size-3.5" />
            </div>
            <span className="font-serif text-base font-normal tracking-tight">Røtter</span>
          </Link>
        </SheetTitle>
        <nav className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => (
            <SheetClose asChild key={item.href}>
              <a
                href={item.href}
                className="flex items-center justify-between rounded-md px-3 py-3 font-serif text-lg tracking-tight text-foreground transition-colors hover:bg-sidebar"
              >
                <span>{item.label}</span>
                <ArrowRight className="size-4 text-muted-foreground" />
              </a>
            </SheetClose>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2 border-t border-border pt-6">
          <SheetClose asChild>
            <Link
              to="/signup"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              Start gratis
              <ArrowRight className="size-3.5" />
            </Link>
          </SheetClose>
          <SheetClose asChild>
            <Link
              to="/login"
              className="inline-flex h-11 items-center justify-center rounded-md border border-border text-sm font-medium text-foreground transition-colors hover:bg-sidebar"
            >
              Logg inn
            </Link>
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function NavAnchor({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
    >
      {children}
    </a>
  );
}

function Hero() {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 pt-20 pb-24 sm:px-10 sm:pt-28 sm:pb-32">
      <div className="grid items-center gap-12 lg:grid-cols-[0.85fr,1.15fr] lg:gap-16">
        <div className="space-y-10">
          <div className="animate-rise" style={{ animationDelay: '0ms' }}>
            <GedcomMarker level="0" tag="HEAD" label="Et arkiv for slekten" />
          </div>

          <h1
            className="animate-rise font-serif text-[clamp(2.75rem,6vw,4.75rem)] font-normal leading-[0.98] tracking-tight"
            style={{ animationDelay: '90ms' }}
          >
            Slekten din,
            <br />
            <em className="italic text-primary">samlet</em> på ett sted.
          </h1>

          <p
            className="animate-rise max-w-md text-[15px] leading-relaxed text-muted-foreground"
            style={{ animationDelay: '180ms' }}
          >
            Røtter er et stille verktøy for å bygge slektstreet grein for grein —
            fra navn på et papir til et levende arkiv som familien kan lese,
            utvide og ta vare på.
          </p>

          <div
            className="animate-rise flex flex-wrap items-center gap-2"
            style={{ animationDelay: '270ms' }}
          >
            <Link
              to="/signup"
              className="group inline-flex h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90"
            >
              Begynn et tre
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/login"
              className="inline-flex h-11 items-center rounded-md px-5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Logg inn
            </Link>
          </div>
        </div>

        <div className="animate-rise relative" style={{ animationDelay: '220ms' }}>
          <HeroCanvas />
        </div>
      </div>
    </section>
  );
}

function HeroCanvas() {
  return (
    <div
      className="overflow-hidden rounded-xl border border-border bg-sidebar shadow-md"
      role="img"
      aria-label="Demo: et familietre med tre generasjoner — du kan dra nodene rundt."
    >
      <div className="h-[360px] w-full sm:h-[440px] lg:h-[520px]">
        <Suspense fallback={<CanvasSkeleton variant="hero" />}>
          <HeroFlow />
        </Suspense>
      </div>
      <div className="flex items-center justify-between border-t border-border bg-background/40 px-4 py-3 font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground/80">
        <span>
          <span className="text-primary">0</span>{' '}
          <span className="text-foreground">@I1@</span>{' '}
          <span className="text-foreground">INDI</span>{' '}
          <span className="text-border">·</span> dra nodene
        </span>
        <span>3 generasjoner</span>
      </div>
    </div>
  );
}

function CanvasSkeleton({ variant }: { variant: 'hero' | 'lerret' }) {
  return (
    <div
      className={cn(
        'flex h-full w-full animate-pulse items-center justify-center',
        variant === 'hero' ? 'bg-sidebar' : 'bg-[hsl(var(--paper))]',
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 200 120" className="h-2/3 w-2/3 opacity-30" fill="none">
        <circle cx="40" cy="20" r="4" className="fill-muted-foreground" />
        <circle cx="100" cy="20" r="4" className="fill-muted-foreground" />
        <circle cx="160" cy="20" r="4" className="fill-muted-foreground" />
        <circle cx="70" cy="60" r="4" className="fill-muted-foreground" />
        <circle cx="130" cy="60" r="4" className="fill-muted-foreground" />
        <circle cx="100" cy="100" r="4" className="fill-muted-foreground" />
        <line x1="40" y1="20" x2="70" y2="60" className="stroke-muted-foreground" strokeWidth="0.6" />
        <line x1="100" y1="20" x2="70" y2="60" className="stroke-muted-foreground" strokeWidth="0.6" />
        <line x1="100" y1="20" x2="130" y2="60" className="stroke-muted-foreground" strokeWidth="0.6" />
        <line x1="160" y1="20" x2="130" y2="60" className="stroke-muted-foreground" strokeWidth="0.6" />
        <line x1="70" y1="60" x2="100" y2="100" className="stroke-muted-foreground" strokeWidth="0.6" />
        <line x1="130" y1="60" x2="100" y2="100" className="stroke-muted-foreground" strokeWidth="0.6" />
      </svg>
    </div>
  );
}

type ShowcaseTab = 'lerret' | 'anetavle' | 'vifte';

function ShowcaseSection() {
  const [tab, setTab] = useState<ShowcaseTab>('lerret');
  return (
    <section id="visninger" className="px-4 py-14 sm:px-6 sm:py-20">
      <div className="mx-auto w-full max-w-6xl rounded-3xl bg-[hsl(var(--accent-deep))] px-6 py-16 text-[hsl(var(--accent-deep-foreground))] sm:px-12 sm:py-20">
        <div className="max-w-3xl space-y-8">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.28em]">
            <span className="text-primary">1</span>
            <span className="text-white/85">OBJE</span>
            <span className="text-white/30">·</span>
            <span className="text-white/70">Tre måter å se familien på</span>
          </div>
          <h2 className="font-serif text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.02] tracking-tight">
            Samme data.
            <br />
            <em className="italic text-primary">Helt ulike historier.</em>
          </h2>
          <p className="max-w-xl text-[15px] leading-relaxed text-white/70">
            Noen ganger vil du se hvor du kommer fra. Andre ganger hvor historien
            din fører. Røtter gir deg både og — med ett klikk.
          </p>
        </div>

        <div className="mt-10 flex flex-wrap gap-2">
          <ShowcasePill active={tab === 'lerret'} onClick={() => setTab('lerret')}>
            Lerret
          </ShowcasePill>
          <ShowcasePill active={tab === 'anetavle'} onClick={() => setTab('anetavle')}>
            Anetavle
          </ShowcasePill>
          <ShowcasePill active={tab === 'vifte'} onClick={() => setTab('vifte')}>
            Vifte-diagram
          </ShowcasePill>
        </div>

        <div className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-[hsl(var(--paper))] shadow-2xl">
          <div className="h-[420px] w-full sm:h-[480px] lg:h-[520px]">
            <div key={tab} className="animate-soft-fade h-full w-full">
              {tab === 'lerret' && (
                <Suspense fallback={<CanvasSkeleton variant="lerret" />}>
                  <ShowcaseLerret />
                </Suspense>
              )}
              {tab === 'anetavle' && <ShowcaseAnetavle />}
              {tab === 'vifte' && <ShowcaseVifte />}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ShowcasePill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex h-10 items-center gap-2 rounded-full border px-5 text-sm font-medium transition-colors',
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-white/10 bg-white/5 text-white/70 hover:border-white/20 hover:bg-white/10 hover:text-white',
      )}
    >
      {children}
    </button>
  );
}

function ShowcaseAnetavle() {
  const W = 760;
  const H = 520;
  const cardW = 150;
  const cardH = 50;
  const cards: { x: number; y: number; name: string; years?: string; focal?: boolean }[] = [
    { x: 30, y: 235, name: 'Anne Hauge', years: '1979', focal: true },
    { x: 230, y: 130, name: 'Henrik Hauge', years: '1948' },
    { x: 230, y: 340, name: 'Marit Holm', years: '1951' },
    { x: 440, y: 30, name: 'Ragnar Hauge', years: '1918—1998' },
    { x: 440, y: 170, name: 'Ebba Lie', years: '1921—2003' },
    { x: 440, y: 290, name: 'Bjørn Holm', years: '1924—2008' },
    { x: 440, y: 430, name: 'Solveig Berg', years: '1927—2011' },
  ];
  const lines: [number, number][] = [
    [0, 1],
    [0, 2],
    [1, 3],
    [1, 4],
    [2, 5],
    [2, 6],
  ];
  return (
    <div className="h-full w-full overflow-hidden p-6">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-full w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <pattern id="anetavleDots" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.8" className="fill-[hsl(var(--paper-dot))]" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#anetavleDots)" rx="6" />
        {lines.map(([from, to], i) => {
          const f = cards[from]!;
          const t = cards[to]!;
          const x1 = f.x + cardW;
          const y1 = f.y + cardH / 2;
          const x2 = t.x;
          const y2 = t.y + cardH / 2;
          const mid = (x1 + x2) / 2;
          return (
            <path
              key={i}
              d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`}
              fill="none"
              className="stroke-[hsl(var(--paper-stroke))]"
              strokeWidth="1.2"
            />
          );
        })}
        {cards.map((c, i) => (
          <g key={i}>
            <rect
              x={c.x}
              y={c.y}
              width={cardW}
              height={cardH}
              rx="5"
              className={cn(
                'fill-background',
                c.focal ? 'stroke-primary' : 'stroke-[hsl(var(--paper-edge))]',
              )}
              strokeWidth={c.focal ? 1.6 : 1}
            />
            {c.focal && (
              <rect
                x={c.x - 3}
                y={c.y - 3}
                width={cardW + 6}
                height={cardH + 6}
                rx="7"
                fill="none"
                className="stroke-primary/25"
                strokeWidth="2"
              />
            )}
            <text
              x={c.x + 12}
              y={c.y + 22}
              className="font-serif fill-foreground"
              style={{ fontSize: 13 }}
            >
              {c.name}
            </text>
            {c.years && (
              <text
                x={c.x + 12}
                y={c.y + 38}
                className="font-mono fill-muted-foreground"
                style={{ fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase' }}
              >
                {c.years}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

function ShowcaseVifte() {
  return <HeroVifte />;
}

function HeroVifte() {
  const RING = 78;
  const generations = 4;
  const outer = generations * RING + 16;
  const labels = [
    { gen: 0, slot: 0, name: 'Du' },
    { gen: 1, slot: 0, name: 'Mor' },
    { gen: 1, slot: 1, name: 'Far' },
    { gen: 2, slot: 0, name: 'Mormor' },
    { gen: 2, slot: 1, name: 'Morfar' },
    { gen: 2, slot: 2, name: 'Farmor' },
    { gen: 2, slot: 3, name: 'Farfar' },
    { gen: 3, slot: 0, name: 'Astrid' },
    { gen: 3, slot: 1, name: 'Olav' },
    { gen: 3, slot: 2, name: 'Sigrid' },
    { gen: 3, slot: 3, name: 'Magnus' },
    { gen: 3, slot: 4, name: 'Ingrid' },
    { gen: 3, slot: 5, name: 'Erik' },
    { gen: 3, slot: 6, name: 'Eline' },
    { gen: 3, slot: 7, name: 'Bjørn' },
  ];
  const slices = labels.map((item) => {
    const slotsInGen = Math.max(1, 2 ** item.gen);
    const sweep = Math.PI / slotsInGen;
    const a0 = -Math.PI + item.slot * sweep;
    const a1 = a0 + sweep;
    const r0 = item.gen === 0 ? 0 : item.gen * RING;
    const r1 = (item.gen + 1) * RING;
    const mid = (a0 + a1) / 2;
    const tr = (r0 + r1) / 2;
    const tx = Math.cos(mid) * tr;
    const ty = Math.sin(mid) * tr;
    const rot = (mid * 180) / Math.PI + 90;
    const p0 = { x: Math.cos(a0) * r0, y: Math.sin(a0) * r0 };
    const p1 = { x: Math.cos(a0) * r1, y: Math.sin(a0) * r1 };
    const p2 = { x: Math.cos(a1) * r1, y: Math.sin(a1) * r1 };
    const p3 = { x: Math.cos(a1) * r0, y: Math.sin(a1) * r0 };
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const d = [
      `M ${p0.x} ${p0.y}`,
      `L ${p1.x} ${p1.y}`,
      `A ${r1} ${r1} 0 ${large} 1 ${p2.x} ${p2.y}`,
      `L ${p3.x} ${p3.y}`,
      `A ${r0} ${r0} 0 ${large} 0 ${p0.x} ${p0.y}`,
      'Z',
    ].join(' ');
    return { d, gen: item.gen, tx, ty, rot, name: item.name, focal: item.gen === 0 };
  });
  return (
    <div className="flex h-full w-full items-center justify-center bg-[hsl(var(--paper))] p-6">
      <svg
        viewBox={`${-outer} ${-outer - 10} ${outer * 2} ${outer + 30}`}
        className="h-full w-full max-w-[720px]"
        preserveAspectRatio="xMidYMid meet"
      >
        {slices.map((s, i) => (
          <g key={i}>
            <path
              d={s.d}
              className={cn(
                s.focal ? 'fill-primary/15 stroke-primary' : 'fill-background stroke-[hsl(var(--paper-edge))]',
              )}
              strokeWidth="1"
            />
            <text
              x={s.tx}
              y={s.ty}
              textAnchor="middle"
              dominantBaseline="middle"
              transform={`rotate(${s.rot} ${s.tx} ${s.ty})`}
              className={cn(
                'pointer-events-none font-serif',
                s.focal ? 'fill-primary' : 'fill-foreground',
              )}
              style={{ fontSize: s.gen === 0 ? 13 : s.gen === 1 ? 11 : 9 }}
            >
              {s.name}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function EpigraphSection() {
  return (
    <section className="border-y border-border bg-sidebar">
      <div className="mx-auto w-full max-w-4xl px-6 py-20 sm:px-10 sm:py-28">
        <GedcomMarker level="1" tag="NOTE" label="Epigraf" />
        <blockquote className="mt-8 font-serif text-[clamp(1.6rem,3.2vw,2.5rem)] font-normal leading-snug tracking-tight">
          <span className="italic">«Den som ikke kjenner sine forfedre,</span>{' '}
          er som et tre uten røtter.»
        </blockquote>
        <div className="mt-6 font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
          — Norsk ordtak
        </div>
      </div>
    </section>
  );
}

function ViewsSection() {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-24 sm:px-10 sm:py-32">
      <div className="grid gap-12 lg:grid-cols-[280px,1fr] lg:gap-20">
        <div className="space-y-4">
          <GedcomMarker level="2" tag="OBJE" label="Visningene" />
          <h2 className="font-serif text-4xl leading-[1.05] tracking-tight">
            Fire måter å lese samme slekt.
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Et tre er aldri bare ett bilde. Veksle mellom visningene som passer
            øyeblikket — overblikk, slektslinje, etterkommere, eller en vifte i
            åtte ledd.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2">
          <ViewItem
            numeral="01"
            title="Lerret"
            body="Et fritt arbeidsbord. Trekk personene dit du selv vil se dem."
            sketch={<CanvasSketch />}
          />
          <ViewItem
            numeral="02"
            title="Stamtavle"
            body="Aner i klassisk form: forfedre brettet ut bakover i tid."
            sketch={<PedigreeIcon />}
          />
          <ViewItem
            numeral="03"
            title="Etterkommere"
            body="Fra én person og nedover — barn, barnebarn, oldebarn."
            sketch={<DescendantsSketch />}
          />
          <ViewItem
            numeral="04"
            title="Vifte"
            body="Generasjoner som ringer rundt et midtpunkt. Tett og lesbart."
            sketch={<FanSketch />}
          />
        </div>
      </div>
    </section>
  );
}

function FormatSharingSection() {
  return (
    <section id="funksjoner" className="border-t border-border bg-sidebar">
      <div className="mx-auto grid w-full max-w-6xl gap-16 px-6 py-24 sm:px-10 sm:py-28 lg:grid-cols-2 lg:gap-24">
        <div className="space-y-8">
          <GedcomMarker level="1" tag="GEDC" label="Format" />
          <h2 className="font-serif text-3xl leading-tight tracking-tight">
            GEDCOM, både inn og ut.
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            Røtter snakker den standarden slektsforskere har brukt i tiår. Du
            eier dataene dine — ta dem med deg når som helst, til hvilket som
            helst annet program.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <FormatBadge label="GEDCOM 5.5" />
            <FormatBadge label="5.5.1" />
            <FormatBadge label="7.0" />
            <FormatBadge label=".ged" />
            <FormatBadge label="JSON" />
          </div>
        </div>

        <div className="space-y-8 lg:border-l lg:border-border lg:pl-16">
          <GedcomMarker level="1" tag="SUBM" label="Deling" />
          <h2 className="font-serif text-3xl leading-tight tracking-tight">
            Slekten skrives <em className="italic">sammen</em>.
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            Inviter familien inn — bestemor som leser, søsknene dine som
            skriver. Hvert tre fører sin egen historikk, slik at ingenting
            forsvinner mellom hendene.
          </p>
          <div className="space-y-px">
            <RoleChip role="Eier" body="oppretter, sletter, deler" />
            <RoleChip role="Redaktør" body="legger til og endrer personer" />
            <RoleChip role="Leser" body="ser alt, rører ingenting" />
          </div>
        </div>
      </div>
    </section>
  );
}

const STEPS: { numeral: string; title: string; body: string }[] = [
  {
    numeral: '01',
    title: 'Start med deg selv',
    body: 'Opprett en konto og legg til det første kortet — deg. Det tar cirka 40 sekunder.',
  },
  {
    numeral: '02',
    title: 'Vokse grein for grein',
    body: 'Foreldre, besteforeldre, oldeforeldre. Dra fra node til node for å koble relasjoner.',
  },
  {
    numeral: '03',
    title: 'Invitér familien',
    body: 'Send en lenke til mor, far eller den tanten som husker alle fødselsdatoer.',
  },
];

function StepsSection() {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-24 sm:px-10 sm:py-32">
      <div className="grid gap-16 lg:grid-cols-[minmax(260px,360px),1fr] lg:gap-24">
        <div className="space-y-4 lg:sticky lg:top-28 lg:self-start">
          <GedcomMarker level="0" pointer="@I1@" tag="INDI" label="Slik kommer du i gang" />
          <h2 className="font-serif text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.02] tracking-tight">
            Tre skritt. Ingen læringskurve.
          </h2>
          <p className="max-w-md pt-2 text-sm leading-relaxed text-muted-foreground">
            Du trenger ikke et kurs. Du trenger fem rolige minutter og et sted å begynne.
          </p>
        </div>

        <ol className="relative">
          <span
            aria-hidden="true"
            className="absolute left-[7px] top-2 bottom-2 w-px bg-border"
          />
          {STEPS.map((s, i) => (
            <li key={s.numeral} className={cn('relative pl-10', i === STEPS.length - 1 ? '' : 'pb-14')}>
              <span
                aria-hidden="true"
                className="absolute left-0 top-1.5 size-[15px] rounded-full border-2 border-primary bg-background"
              />
              <div className="font-mono text-[10px] uppercase tracking-[0.28em] text-primary">
                {s.numeral} · skritt
              </div>
              <h3 className="mt-3 font-serif text-2xl tracking-tight sm:text-[28px]">
                {s.title}
              </h3>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
                {s.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function TestimonialsSection() {
  return (
    <section
      id="historie"
      className="border-y border-border bg-sidebar"
    >
      <div className="mx-auto w-full max-w-6xl px-6 py-24 sm:px-10 sm:py-32">
        <div className="max-w-2xl space-y-4">
          <GedcomMarker level="1" tag="SOUR" label="Det folk sier" />
          <h2 className="font-serif text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.02] tracking-tight">
            Historier, fortalt videre.
          </h2>
        </div>

        <div className="mt-16 grid gap-8 lg:grid-cols-3">
          <Testimonial
            quote="Vi samlet tre generasjoner på én ettermiddag. Bestemor ble rørt til tårer da hun så foreldrene sine på skjermen igjen."
            name="Kari Nilsen"
            place="Lillehammer"
          />
          <Testimonial
            quote="Endelig et verktøy som ikke ser ut som en databaseapplikasjon. Det føles som å bla i et familiealbum."
            name="Olav Røed"
            place="Trondheim"
          />
          <Testimonial
            quote="Jeg har brukt to ettermiddager på å digitalisere 80 år med bilder. Nå kan kusinen min i USA se alt sammen."
            name="Magnus Hauge"
            place="Røros"
          />
        </div>
      </div>
    </section>
  );
}

function Testimonial({ quote, name, place }: { quote: string; name: string; place: string }) {
  return (
    <figure className="flex flex-col gap-6">
      <div
        className="font-serif text-3xl leading-none text-primary"
        aria-hidden="true"
      >
        &ldquo;
      </div>
      <blockquote className="font-serif text-[17px] leading-relaxed tracking-tight text-foreground">
        {quote}
      </blockquote>
      <figcaption className="border-t border-border pt-4">
        <div className="font-serif text-base tracking-tight">{name}</div>
        <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
          {place}
        </div>
      </figcaption>
    </figure>
  );
}

function PricingSection() {
  return (
    <section id="priser" className="mx-auto w-full max-w-6xl px-6 py-24 sm:px-10 sm:py-32">
      <div className="max-w-2xl space-y-4">
        <GedcomMarker level="1" tag="_PRIC" label="Priser" />
        <h2 className="font-serif text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.02] tracking-tight">
          Gratis å begynne. Alltid.
        </h2>
        <p className="max-w-lg text-[15px] leading-relaxed text-muted-foreground">
          Betal kun dersom du har behov for mer. Ingen bindingstid, ingen
          overraskelser.
        </p>
      </div>

      <div className="mt-16 grid items-stretch gap-6 lg:grid-cols-3">
        <PricingCard
          tag="Gratis"
          name="Spire"
          tagline="For deg som vil begynne i kveld."
          price="0 kr"
          period="/måned"
          features={[
            'Inntil 50 personer',
            '1 tre',
            '500 MB foto-lagring',
            'GEDCOM-eksport',
          ]}
          cta="Start gratis"
          ctaTo="/signup"
        />
        <PricingCard
          tag="Anbefalt"
          name="Slekt"
          tagline="For familier som vil gro sammen."
          price="49 kr"
          period="/måned"
          features={[
            'Alt i Spire, pluss:',
            'Ubegrenset personer',
            'Inntil 5 trær',
            '20 GB foto-lagring',
            'Samarbeid (inntil 10)',
            'Vifte + anetavle i høy oppløsning',
          ]}
          cta="Prøv 30 dager gratis"
          ctaTo="/signup"
          highlighted
        />
        <PricingCard
          tag="For familier"
          name="Arkiv"
          tagline="For den store familien og fremtiden."
          price="129 kr"
          period="/måned"
          features={[
            'Alt i Slekt, pluss:',
            'Ubegrenset trær og samarbeid',
            '200 GB foto-lagring',
            'Arkiv-trygghet (30-års garanti)',
            'Prioritert støtte',
          ]}
          cta="Snakk med oss"
          ctaTo="/signup"
        />
      </div>
    </section>
  );
}

function PricingCard({
  tag,
  name,
  tagline,
  price,
  period,
  features,
  cta,
  ctaTo,
  highlighted,
}: {
  tag: string;
  name: string;
  tagline: string;
  price: string;
  period: string;
  features: string[];
  cta: string;
  ctaTo: string;
  highlighted?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col rounded-2xl border bg-background p-8 transition-shadow',
        highlighted
          ? 'border-primary shadow-xl lg:scale-[1.04] lg:py-10'
          : 'border-border shadow-sm hover:shadow-md',
      )}
    >
      <div className="flex items-center justify-between">
        <span
          className={cn(
            'inline-flex h-6 items-center rounded-full px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em]',
            highlighted
              ? 'bg-primary text-primary-foreground'
              : 'bg-sidebar text-muted-foreground',
          )}
        >
          {tag}
        </span>
      </div>
      <div className="mt-6 space-y-1">
        <h3 className="font-serif text-3xl tracking-tight">{name}</h3>
        <p className="text-sm text-muted-foreground">{tagline}</p>
      </div>
      <div className="mt-6 flex items-baseline gap-1.5">
        <span className="font-serif text-5xl tracking-tight">{price}</span>
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          {period}
        </span>
      </div>
      <ul className="mt-8 space-y-3 border-t border-border pt-6">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-sm">
            <Check
              className={cn(
                'mt-0.5 size-4 shrink-0',
                highlighted ? 'text-primary' : 'text-muted-foreground',
              )}
            />
            <span className="text-foreground/85">{f}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-8">
        <Link
          to={ctaTo}
          className={cn(
            'inline-flex h-11 w-full items-center justify-center rounded-md text-sm font-medium transition-colors',
            highlighted
              ? 'bg-primary text-primary-foreground hover:bg-primary/90'
              : 'border border-border bg-background text-foreground hover:bg-sidebar',
          )}
        >
          {cta}
        </Link>
      </div>
    </div>
  );
}

const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: 'Eier jeg dataene mine?',
    a: 'Ja. Du kan eksportere hele treet ditt til GEDCOM (5.5, 5.5.1 eller 7.0) når som helst. Vi bruker aldri dataene dine til noe annet enn å vise dem til deg og dem du har delt med.',
  },
  {
    q: 'Hva skjer hvis jeg slutter å betale?',
    a: 'Treet ditt forblir tilgjengelig for lesing. Du kan fortsatt eksportere alt til GEDCOM. Du mister bare muligheten til å redigere eller invitere flere før du oppgraderer igjen.',
  },
  {
    q: 'Kan jeg importere fra et annet program?',
    a: 'Ja. De fleste slektsprogrammer eksporterer GEDCOM. Last opp filen i Røtter, så bygger vi opp treet for deg — vanligvis på sekunder.',
  },
  {
    q: 'Hvor sikre er bildene jeg laster opp?',
    a: 'Bildene lagres kryptert hos Cloudflare R2 i Europa. Bare du og personer du har gitt tilgang kan se dem.',
  },
  {
    q: 'Kan flere i familien redigere samtidig?',
    a: 'Ja. Røtter håndterer flere samtidige redigeringer uten konflikter — så lenge dere jobber på forskjellige felt. Skulle to personer endre samme felt, varsler vi og lar deg velge.',
  },
];

function FaqSection() {
  return (
    <section id="sporsmal" className="border-y border-border bg-sidebar">
      <div className="mx-auto grid w-full max-w-6xl gap-16 px-6 py-24 sm:px-10 sm:py-32 lg:grid-cols-[320px,1fr] lg:gap-24">
        <div className="space-y-4">
          <GedcomMarker level="1" tag="NOTE" label="Spørsmål" />
          <h2 className="font-serif text-[clamp(2rem,4.5vw,3rem)] leading-[1.05] tracking-tight">
            Ofte stilte spørsmål.
          </h2>
        </div>
        <div className="border-t border-border">
          {FAQ_ITEMS.map((item) => (
            <FaqItem key={item.q} q={item.q} a={item.a} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="border-b border-border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="group flex w-full items-start justify-between gap-6 py-6 text-left transition-colors hover:text-primary"
        aria-expanded={open}
        aria-controls={panelId}
      >
        <span className="font-serif text-lg tracking-tight">{q}</span>
        <ChevronDown
          className={cn(
            'mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-300',
            open && 'rotate-180 text-primary',
          )}
        />
      </button>
      <div
        id={panelId}
        role="region"
        className={cn(
          'grid transition-[grid-template-rows] duration-300 ease-out',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="overflow-hidden">
          <p className="max-w-2xl pb-6 text-sm leading-relaxed text-muted-foreground">
            {a}
          </p>
        </div>
      </div>
    </div>
  );
}

function FinalCtaSection() {
  return (
    <section className="px-4 py-14 sm:px-6 sm:py-20">
      <div className="mx-auto w-full max-w-6xl overflow-hidden rounded-3xl bg-[hsl(var(--accent-deep))] px-6 py-20 text-[hsl(var(--accent-deep-foreground))] sm:px-12 sm:py-28">
        <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
          <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.28em]">
            <span className="text-primary">0</span>
            <span className="text-white/85">TRLR</span>
            <span className="text-white/30">·</span>
            <span className="text-white/70">Begynn</span>
          </div>
          <h2 className="mt-6 font-serif text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.98] tracking-tight">
            Slekten din venter.
            <br />
            <em className="italic text-primary">Begynn i kveld.</em>
          </h2>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-white/70">
            Gratis for alltid. Ingen kredittkort. Ta de første fem minuttene nå
            — fortell historien videre.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-2">
            <Link
              to="/signup"
              className="group inline-flex h-12 items-center gap-2 rounded-md bg-primary px-7 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90"
            >
              Start ditt første tre
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/login"
              className="inline-flex h-12 items-center rounded-md border border-white/15 bg-[hsl(var(--accent-deep-2))] px-7 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white"
            >
              Logg inn
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-border bg-sidebar">
      <div className="mx-auto w-full max-w-6xl px-6 pt-16 pb-10 sm:px-10">
        <div className="grid gap-12 lg:grid-cols-[2fr,1fr,1fr]">
          <div className="space-y-4">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex size-7 items-center justify-center rounded-sm bg-primary/10 text-primary">
                <TreePine className="size-3.5" />
              </div>
              <span className="font-serif text-base tracking-tight">Røtter</span>
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Et varmt, moderne rom for familiehistorien din. Laget i Lillehammer.
            </p>
          </div>

          <FooterColumn title="Produkt">
            <FooterLink href="#funksjoner">Funksjoner</FooterLink>
            <FooterLink href="#visninger">Visninger</FooterLink>
            <FooterLink href="#priser">Priser</FooterLink>
            <FooterLinkRoute to="/login">Åpne appen</FooterLinkRoute>
          </FooterColumn>

          <FooterColumn title="Mer">
            <FooterLink href="#historie">Vår historie</FooterLink>
            <FooterLink href="#sporsmal">Spørsmål</FooterLink>
          </FooterColumn>
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
          <span>© {new Date().getFullYear()} Røtter. Alle rettigheter forbeholdt.</span>
          <span>Laget med omtanke i Lillehammer, Norge</span>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <h4 className="font-mono text-[10px] font-semibold uppercase tracking-[0.25em] text-foreground">
        {title}
      </h4>
      <ul className="space-y-2.5">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <a
        href={href}
        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        {children}
      </a>
    </li>
  );
}

function FooterLinkRoute({ to, children }: { to: '/login' | '/signup'; children: React.ReactNode }) {
  return (
    <li>
      <Link
        to={to}
        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        {children}
      </Link>
    </li>
  );
}

function GedcomMarker({
  level,
  pointer,
  tag,
  label,
}: {
  level: string;
  pointer?: string;
  tag: string;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.28em] text-muted-foreground">
      <span className="text-primary">{level}</span>
      {pointer && <span className="text-foreground">{pointer}</span>}
      <span className="text-foreground">{tag}</span>
      <span className="text-border">·</span>
      <span>{label}</span>
    </div>
  );
}

function ViewItem({
  numeral,
  title,
  body,
  sketch,
}: {
  numeral: string;
  title: string;
  body: string;
  sketch: React.ReactNode;
}) {
  return (
    <div className="group relative flex flex-col gap-5 bg-background p-8 transition-colors hover:bg-sidebar/50">
      <div className="flex items-start justify-between">
        <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
          {numeral}.
        </div>
        <div className="h-16 w-20 text-foreground/70 transition-colors group-hover:text-primary">
          {sketch}
        </div>
      </div>
      <div className="space-y-2">
        <h4 className="font-serif text-xl tracking-tight">{title}</h4>
        <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

function CanvasSketch() {
  return (
    <svg viewBox="0 0 80 64" className="h-full w-full" fill="none" aria-hidden="true">
      <circle cx="20" cy="22" r="5" className="fill-current" />
      <circle cx="55" cy="18" r="5" className="fill-current" />
      <circle cx="38" cy="44" r="5" className="fill-current" />
      <line x1="20" y1="22" x2="38" y2="44" className="stroke-current" strokeWidth="1" />
      <line x1="55" y1="18" x2="38" y2="44" className="stroke-current" strokeWidth="1" />
    </svg>
  );
}

function PedigreeIcon() {
  return (
    <svg viewBox="0 0 80 64" className="h-full w-full" fill="none" aria-hidden="true">
      <line x1="40" y1="54" x2="20" y2="34" className="stroke-current" strokeWidth="1" />
      <line x1="40" y1="54" x2="60" y2="34" className="stroke-current" strokeWidth="1" />
      <line x1="20" y1="34" x2="10" y2="14" className="stroke-current" strokeWidth="1" />
      <line x1="20" y1="34" x2="30" y2="14" className="stroke-current" strokeWidth="1" />
      <line x1="60" y1="34" x2="50" y2="14" className="stroke-current" strokeWidth="1" />
      <line x1="60" y1="34" x2="70" y2="14" className="stroke-current" strokeWidth="1" />
      <circle cx="40" cy="54" r="4" className="fill-current" />
      <circle cx="20" cy="34" r="3.5" className="fill-current" />
      <circle cx="60" cy="34" r="3.5" className="fill-current" />
      <circle cx="10" cy="14" r="3" className="fill-current" />
      <circle cx="30" cy="14" r="3" className="fill-current" />
      <circle cx="50" cy="14" r="3" className="fill-current" />
      <circle cx="70" cy="14" r="3" className="fill-current" />
    </svg>
  );
}

function DescendantsSketch() {
  return (
    <svg viewBox="0 0 80 64" className="h-full w-full" fill="none" aria-hidden="true">
      <line x1="40" y1="10" x2="20" y2="30" className="stroke-current" strokeWidth="1" />
      <line x1="40" y1="10" x2="60" y2="30" className="stroke-current" strokeWidth="1" />
      <line x1="20" y1="30" x2="10" y2="50" className="stroke-current" strokeWidth="1" />
      <line x1="20" y1="30" x2="30" y2="50" className="stroke-current" strokeWidth="1" />
      <line x1="60" y1="30" x2="50" y2="50" className="stroke-current" strokeWidth="1" />
      <line x1="60" y1="30" x2="70" y2="50" className="stroke-current" strokeWidth="1" />
      <circle cx="40" cy="10" r="4" className="fill-current" />
      <circle cx="20" cy="30" r="3.5" className="fill-current" />
      <circle cx="60" cy="30" r="3.5" className="fill-current" />
      <circle cx="10" cy="50" r="3" className="fill-current" />
      <circle cx="30" cy="50" r="3" className="fill-current" />
      <circle cx="50" cy="50" r="3" className="fill-current" />
      <circle cx="70" cy="50" r="3" className="fill-current" />
    </svg>
  );
}

function FanSketch() {
  const cx = 40;
  const cy = 56;
  const arc = (r0: number, r1: number, a0: number, a1: number) => {
    const p0 = { x: cx + Math.cos(a0) * r0, y: cy + Math.sin(a0) * r0 };
    const p1 = { x: cx + Math.cos(a0) * r1, y: cy + Math.sin(a0) * r1 };
    const p2 = { x: cx + Math.cos(a1) * r1, y: cy + Math.sin(a1) * r1 };
    const p3 = { x: cx + Math.cos(a1) * r0, y: cy + Math.sin(a1) * r0 };
    return `M ${p0.x} ${p0.y} L ${p1.x} ${p1.y} A ${r1} ${r1} 0 0 1 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A ${r0} ${r0} 0 0 0 ${p0.x} ${p0.y} Z`;
  };
  const segments: { d: string }[] = [];
  const rings = [0, 10, 20, 30];
  const counts = [1, 2, 4];
  for (let g = 0; g < counts.length; g++) {
    const r0 = rings[g]!;
    const r1 = rings[g + 1]!;
    const slots = counts[g]!;
    const sweep = Math.PI / slots;
    for (let s = 0; s < slots; s++) {
      const a0 = -Math.PI + s * sweep;
      const a1 = a0 + sweep;
      segments.push({ d: arc(r0, r1, a0, a1) });
    }
  }
  return (
    <svg viewBox="0 0 80 64" className="h-full w-full" fill="none" aria-hidden="true">
      {segments.map((s, i) => (
        <path key={i} d={s.d} className="fill-background stroke-current" strokeWidth="1" />
      ))}
      <circle cx={cx} cy={cy} r={2.5} className="fill-current" />
    </svg>
  );
}

function FormatBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex h-7 items-center rounded-sm border border-border bg-background px-2.5 font-mono text-[10px] uppercase tracking-[0.2em] text-foreground">
      {label}
    </span>
  );
}

function RoleChip({ role, body }: { role: string; body: string }) {
  return (
    <div className="flex items-baseline gap-4 border-b border-border/60 py-3 last:border-b-0">
      <div className="w-24 shrink-0 font-serif text-base italic">{role}</div>
      <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
        {body}
      </div>
    </div>
  );
}

function greeting() {
  const hr = new Date().getHours();
  if (hr < 5) return 'God natt';
  if (hr < 10) return 'God morgen';
  if (hr < 17) return 'God ettermiddag';
  return 'God kveld';
}

function relDate(d: Date) {
  const diff = Date.now() - d.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days < 1) return 'i dag';
  if (days < 2) return 'i går';
  if (days < 7) return `for ${days} dager siden`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `for ${weeks} uke${weeks === 1 ? '' : 'r'} siden`;
  const months = Math.floor(days / 30);
  if (months < 12) return `for ${months} måned${months === 1 ? '' : 'er'} siden`;
  return `for ${Math.floor(days / 365)} år siden`;
}

function extractYear(raw: string | null): number | null {
  if (!raw) return null;
  const m = raw.match(/(\d{4})/);
  return m ? Number(m[1]) : null;
}

function HomePage() {
  const me = useQuery(meQuery);
  const trees = useQuery(treesQuery);
  const activity = useQuery(userActivityQuery);
  const deleteTree = useDeleteTree();

  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<{ id: string; name: string } | null>(null);
  const [toRename, setToRename] = useState<{ id: string; name: string } | null>(null);

  const userName = me.data?.user?.name?.split(' ')[0] ?? 'der';
  const activeList = (trees.data ?? []).slice().sort((a, b) => {
    const au = new Date(a.updatedAt).getTime();
    const bu = new Date(b.updatedAt).getTime();
    return bu - au;
  });
  const hero = activeList[0];
  const rest = activeList.slice(1);

  const heroPeople = useQuery({ ...peopleQuery(hero?.id ?? ''), enabled: !!hero });
  const heroStats = useMemo(() => {
    const rows = heroPeople.data ?? [];
    if (rows.length === 0) return null;
    const years: number[] = [];
    for (const r of rows) {
      const b = extractYear(r.birthDate);
      const d = extractYear(r.deathDate);
      if (b) years.push(b);
      if (d) years.push(d);
    }
    const minYear = years.length ? Math.min(...years) : null;
    const maxYear = years.length ? Math.max(...years) : null;
    return {
      people: rows.length,
      minYear,
      maxYear,
    };
  }, [heroPeople.data]);

  const activityEntries: ActivityEntry[] = useMemo(() => {
    return (activity.data ?? []).map((a) => ({
      id: a.id,
      treeId: a.treeId,
      treeName: a.treeName,
      entityKind: a.entityKind,
      targetName: a.targetName,
      changedFields: a.changedFields,
      at: a.at,
      actorName: a.actorName,
      actorEmail: a.actorEmail,
    }));
  }, [activity.data]);

  const lastUpdatedSummary = hero ? relDate(new Date(hero.updatedAt)) : null;

  if (!trees.isLoading && activeList.length === 0) {
    return (
      <div className="flex flex-1 flex-col px-8 py-10">
        <header className="mb-10 space-y-2">
          <h1 className="font-serif text-5xl tracking-tight">
            {greeting()}, {userName}.
          </h1>
          <p className="text-base text-muted-foreground">
            Du har ingen trær ennå — la oss begynne.
          </p>
        </header>
        <EmptyTreeState onCreate={() => setCreating(true)} />
        <NewTreeDialog open={creating} onOpenChange={setCreating} />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col px-8 py-10">
      <header className="mb-10 space-y-2">
        <h1 className="font-serif text-5xl tracking-tight">
          {greeting()}, {userName}.
        </h1>
        {lastUpdatedSummary && (
          <p className="max-w-2xl text-base text-muted-foreground">
            Sist oppdatert {lastUpdatedSummary}.
            {hero && ` ${hero.name} er det siste treet du jobbet i.`}
          </p>
        )}
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr,360px]">
        <div className="space-y-10">
          {hero && (
            <div className="group relative overflow-hidden rounded-2xl bg-primary p-8 text-primary-foreground shadow-sm transition-shadow hover:shadow-md">
              <Link
                to="/trees/$treeId/canvas"
                params={{ treeId: hero.id }}
                className="flex min-h-[280px] flex-col justify-between gap-8"
              >
                <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/70">
                  Hovedtre
                </div>
                <div className="space-y-4">
                  <h2 className="font-serif text-5xl tracking-tight">{hero.name}</h2>
                  {heroStats && heroStats.people > 0 && (
                    <p className="max-w-lg text-sm text-primary-foreground/90">
                      {heroStats.people} {heroStats.people === 1 ? 'person' : 'personer'}
                      {heroStats.minYear && heroStats.maxYear && (
                        <> fra {heroStats.minYear} til {heroStats.maxYear}</>
                      )}
                      .
                    </p>
                  )}
                  {hero.description && (
                    <p className="max-w-lg text-sm text-primary-foreground/80">
                      {hero.description}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-x-6 gap-y-1 pt-3 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-primary-foreground/80">
                    {heroStats && heroStats.people > 0 && (
                      <span>{heroStats.people} Personer</span>
                    )}
                    {heroStats?.minYear && heroStats.maxYear && (
                      <span>
                        {heroStats.minYear} — {heroStats.maxYear === new Date().getFullYear() ? 'I dag' : heroStats.maxYear}
                      </span>
                    )}
                    <span>v{hero.version}</span>
                    <span>GEDCOM {hero.gedcomVersion}</span>
                  </div>
                </div>
              </Link>
              <div className="absolute right-3 top-3">
                <TreeActionsMenu
                  treeId={hero.id}
                  onRename={() => setToRename({ id: hero.id, name: hero.name })}
                  onDelete={() => setToDelete({ id: hero.id, name: hero.name })}
                  variant="light"
                />
              </div>
            </div>
          )}

          <section>
            <div className="mb-4">
              <h2 className="font-serif text-3xl tracking-tight">Alle trær</h2>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {rest.map((t) => (
                <div
                  key={t.id}
                  className="group relative flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm transition-colors hover:border-primary/40"
                >
                  <Link
                    to="/trees/$treeId/canvas"
                    params={{ treeId: t.id }}
                    className="flex flex-col gap-3"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      Oppdatert {relDate(new Date(t.updatedAt))}
                    </div>
                    <div>
                      <div className="font-serif text-xl tracking-tight">{t.name}</div>
                      {t.description ? (
                        <div className="text-sm text-muted-foreground">{t.description}</div>
                      ) : (
                        <div className="text-sm text-muted-foreground">—</div>
                      )}
                    </div>
                    <div className="pt-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      v{t.version} · GEDCOM {t.gedcomVersion}
                    </div>
                  </Link>
                  <div className="absolute right-2 top-2">
                    <TreeActionsMenu
                      treeId={t.id}
                      onRename={() => setToRename({ id: t.id, name: t.name })}
                      onDelete={() => setToDelete({ id: t.id, name: t.name })}
                    />
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setCreating(true)}
                className="flex min-h-[88px] items-center justify-center gap-2 rounded-xl border border-dashed bg-card/40 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-card hover:text-foreground"
              >
                <Plus className="size-4" />
                Nytt tre
              </button>

              {rest.length === 0 && !hero && trees.isLoading && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <TreePine className="size-4" />
                  Laster trær...
                </div>
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Siste aktivitet
              </h3>
              <Link
                to="/aktivitet"
                className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:text-foreground"
              >
                Se alt
                <SquareArrowOutUpRight className="size-2.5" />
              </Link>
            </div>
            <ActivityList
              entries={activityEntries.slice(0, 6)}
              selfEmail={me.data?.user?.email ?? undefined}
              compact
            />
          </div>
        </aside>
      </div>

      <NewTreeDialog open={creating} onOpenChange={setCreating} />

      {toRename && (
        <RenameTreeDialog
          open={!!toRename}
          onOpenChange={(v) => {
            if (!v) setToRename(null);
          }}
          treeId={toRename.id}
          currentName={toRename.name}
        />
      )}

      <AlertDialog
        open={toDelete !== null}
        onOpenChange={(v) => !v && setToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Slette «{toDelete?.name}»?</AlertDialogTitle>
            <AlertDialogDescription>
              Alle personer og familier i dette treet slettes permanent.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Avbryt</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (toDelete) await deleteTree.mutateAsync(toDelete.id);
                setToDelete(null);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Slett
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

interface TreeActionsMenuProps {
  treeId: string;
  onRename?: () => void;
  onDelete: () => void;
  variant?: 'default' | 'light';
}

function TreeActionsMenu({
  treeId,
  onRename,
  onDelete,
  variant = 'default',
}: TreeActionsMenuProps) {
  const light = variant === 'light';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'h-7 w-7 transition-opacity data-[state=open]:opacity-100',
            light
              ? 'text-primary-foreground/80 opacity-70 hover:bg-primary-foreground/10 hover:text-primary-foreground'
              : 'opacity-0 group-hover:opacity-100',
          )}
          aria-label="Handlinger"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Eksporter GEDCOM</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <a href={gedcomExportUrl(treeId, 'v7-text')}>
            <Download className="size-4" />
            v7.0 (.ged)
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={gedcomExportUrl(treeId, 'v7-json')}>
            <Download className="size-4" />
            v7.0 (JSON)
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={gedcomExportUrl(treeId, 'v5.5.1-text')}>
            <Download className="size-4" />
            v5.5.1 (.ged)
          </a>
        </DropdownMenuItem>
        {onRename && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onRename}>
              <Pencil className="size-4" />
              Gi nytt navn
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={onDelete}
          className="text-destructive focus:text-destructive"
        >
          <Trash2 className="size-4" />
          Slett tre
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
