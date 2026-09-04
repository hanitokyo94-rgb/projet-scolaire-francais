import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  CheckIcon,
  ArrowRightIcon,
  ZapIcon,
  SparklesIcon,
  ChevronDownIcon,
  ChevronRight,
  ExternalLink,
  Users,
  BookOpen,
  LayoutDashboard,
  LogOut,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isAuthenticated, getSession, clearSession } from '@/lib/auth';

const plans = [
  {
    name: 'Free Trial',
    price: '$0',
    period: '3 days',
    description: 'Full exploratory trial to test Drox AI agent capabilities on your Discord server.',
    features: [
      '$5 - $10 AI trial credit included',
      'Instant 1-click activation per server',
      'Full conversational AI commands',
      'Standard ticket & application panels',
      'Essential server protection & moderation',
      'Automatic rollover to Free plan after 3 days',
    ],
    cta: 'Start Free Trial',
    popular: false,
    color: 'bg-white/[0.02] border-white/10 hover:border-white/20',
  },
  {
    name: 'Free',
    price: '$0',
    period: '/month',
    description: 'Permanent free tier for personal communities and basic server management.',
    features: [
      'Monthly free AI credit allowance',
      'Access to Lite AI model',
      '1 Ticket panel limit',
      '1 Application panel limit',
      '1 Suggestion & feedback panel',
      'Standard anti-spam & server protection',
      'Automated welcome messages & basic roles',
      'Community Discord support',
    ],
    cta: 'Get Started Free',
    popular: false,
    color: 'bg-white/[0.02] border-white/10 hover:border-white/20',
  },
  {
    name: 'Pro',
    price: '$7',
    period: '/month',
    description: 'For growing, active Discord servers requiring higher capacity and advanced AI.',
    features: [
      '$50 monthly AI credits renewed every month',
      'Access to Standard & Pro AI models',
      '3 Panels per module (Tickets, Apps, Suggestions)',
      'Enhanced anti-raid & anti-nuke protection',
      'Automated server backups & rollback recovery',
      'Custom voice channel generator (TempVoice)',
      'Leveling system with role reward triggers',
      'Priority 24/7 technical support',
    ],
    cta: 'Upgrade to Pro',
    popular: true,
    color: 'bg-gradient-to-b from-[#fd86db]/10 to-transparent border-[#fd86db]/50 shadow-[0_0_35px_rgba(253,134,219,0.15)] hover:border-[#fd86db]/80',
  },
  {
    name: 'Max',
    price: '$14',
    period: '/month',
    description: 'Ultimate power for large communities with custom branding and complete feature unlock.',
    features: [
      '$100 monthly AI credits renewed every month',
      'Access to all AI models including Ultra',
      'AI Characters & custom persona creation',
      'Full bot whitelabel (Custom name, avatar & status)',
      'Unlimited panels across all modules',
      'Maximum anti-nuke & audit protection suite',
      'Full server data & settings migration tool',
      'Highest priority direct engineering support',
    ],
    cta: 'Get Max',
    popular: false,
    color: 'bg-white/[0.02] border-white/10 hover:border-white/20',
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    description: 'Dedicated infrastructure, custom training, and tailored contracts for large-scale servers.',
    features: [
      'Dedicated bot instance with zero-latency execution',
      'Custom AI model fine-tuned on your server data',
      'Unlimited AI credits & custom monthly billing',
      '99.9% uptime SLA with enterprise redundancy',
      'Custom webhooks, API access & integrations',
      'Dedicated account manager & 1-on-1 Discord channel',
    ],
    cta: 'Contact Sales',
    popular: false,
    color: 'bg-white/[0.02] border-white/10 hover:border-white/20',
  },
];

const topUpPacks = [
  { amount: '$10', credits: '100 Credits', desc: 'Standard top-up for everyday tasks' },
  { amount: '$25', credits: '280 Credits', desc: 'Popular bundle with +12% bonus credits', popular: true },
  { amount: '$50', credits: '600 Credits', desc: 'High-volume usage for active communities' },
  { amount: '$100', credits: '1,300 Credits', desc: 'Maximum value pack for heavy AI workloads' },
];

const faqs = [
  {
    q: 'How are AI Credits consumed?',
    a: 'Credits are deducted per AI interaction depending on the model chosen (Lite, Standard, Pro, or Ultra). You can inspect real-time usage in your dashboard under the Usage tab.',
  },
  {
    q: 'Can I cancel or switch my plan at any time?',
    a: 'Yes, you can upgrade, downgrade, or cancel your subscription at any time directly from the Billing settings in your dashboard.',
  },
  {
    q: 'What happens when my AI credits run out?',
    a: 'Your core bot features (tickets, auto-roles, moderation, and welcome systems) continue operating without interruption. AI agent commands pause until your monthly cycle refreshes or you purchase a Top-Up pack.',
  },
  {
    q: 'Do Top-Up credits expire?',
    a: 'No! Purchased Top-Up credits never expire and stay in your server balance until consumed.',
  },
];

export default function PricingSectionStacked() {
  const [, navigate] = useLocation();
  const session = getSession();
  const user = session?.user;
  const userAvatarUrl = user?.avatar
    ? `https://cdn.discordapp.com/avatars/${user.discordId || user.id}/${user.avatar}.png`
    : `https://cdn.discordapp.com/embed/avatars/${parseInt(user?.discordId || user?.id || "0", 10) % 5}.png`;

  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [resourcesDropdownOpen, setResourcesDropdownOpen] = useState(false);

  const userDropdownRef = useRef<HTMLDivElement>(null);
  const resourcesDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        userDropdownRef.current &&
        !userDropdownRef.current.contains(e.target as Node)
      ) {
        setUserDropdownOpen(false);
      }
      if (
        resourcesDropdownRef.current &&
        !resourcesDropdownRef.current.contains(e.target as Node)
      ) {
        setResourcesDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCta = (planName: string) => {
    if (isAuthenticated()) {
      navigate('/dashboard');
    } else {
      window.location.href =
        'https://discord.com/oauth2/authorize?client_id=1317358560669208607&permissions=8&integration_type=0&scope=bot';
    }
  };

  return (
    <div className="min-h-screen bg-[#161616] text-white selection:bg-[#fd86db] selection:text-[#161616]">
      {/* ── Top Navigation Bar ── */}
      <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#161616]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="flex items-center gap-3 transition-opacity hover:opacity-85"
          >
            <img src="/drox.png" alt="Drox" className="h-8 w-8 rounded-lg object-contain shadow-[0_0_15px_rgba(253,134,219,0.3)]" />
            <span className="font-serif text-xl tracking-wider text-white">DROX</span>
          </a>

          <nav className="hidden items-center gap-8 md:flex">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="text-sm text-white/60 transition-colors hover:text-white"
            >
              Home
            </a>

            <div className="relative" ref={resourcesDropdownRef}>
              <button
                onClick={() => setResourcesDropdownOpen(!resourcesDropdownOpen)}
                className="flex items-center gap-1 text-sm text-white/60 transition-colors hover:text-white"
              >
                <span>Resources</span>
                <ChevronDownIcon
                  className={cn(
                    'h-3.5 w-3.5 transition-transform duration-200',
                    resourcesDropdownOpen && 'rotate-180'
                  )}
                />
              </button>

              {resourcesDropdownOpen && (
                <div className="absolute left-0 top-full mt-3 w-48 rounded-xl border border-white/12 bg-[#121216]/95 p-1.5 shadow-2xl backdrop-blur-xl">
                  <a
                    href="https://discord.gg"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-xs text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                    onClick={() => setResourcesDropdownOpen(false)}
                  >
                    <span>Docs</span>
                    <BookOpen className="h-3.5 w-3.5 opacity-60" />
                  </a>
                  <a
                    href="https://discord.com/oauth2/authorize?client_id=1317358560669208607&permissions=8&integration_type=0&scope=bot"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-xs text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                    onClick={() => setResourcesDropdownOpen(false)}
                  >
                    <span>Add Bot</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-60" />
                  </a>
                  <a
                    href="https://discord.gg"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-xs text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                    onClick={() => setResourcesDropdownOpen(false)}
                  >
                    <span>Team</span>
                    <Users className="h-3.5 w-3.5 opacity-60" />
                  </a>
                  <button
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                    onClick={() => {
                      setResourcesDropdownOpen(false);
                      if (isAuthenticated()) {
                        navigate('/dashboard');
                      } else {
                        handleCta('nav');
                      }
                    }}
                  >
                    <span>Dashboard</span>
                    <LayoutDashboard className="h-3.5 w-3.5 opacity-60" />
                  </button>
                </div>
              )}
            </div>

            <a href="/pricing" className="text-sm font-semibold text-white">
              Pricing
            </a>
          </nav>

          <div className="relative" ref={userDropdownRef}>
            {isAuthenticated() && user ? (
              <>
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2.5 rounded-full border border-white/15 bg-[#1e2032]/80 px-3.5 py-1.5 shadow-lg backdrop-blur-md transition-all hover:bg-[#282b45]"
                >
                  <img
                    src={userAvatarUrl}
                    alt={user.username}
                    className="h-7 w-7 rounded-full border border-white/20 object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src =
                        'https://cdn.discordapp.com/embed/avatars/0.png';
                    }}
                  />
                  <span className="max-w-[130px] truncate text-xs font-semibold text-white sm:text-sm">
                    {user.username}
                  </span>
                  <ChevronDownIcon
                    className={cn(
                      'h-3.5 w-3.5 text-white/70 transition-transform duration-200',
                      userDropdownOpen && 'rotate-180'
                    )}
                  />
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 top-full mt-2 w-44 rounded-xl border border-white/12 bg-[#121216]/95 p-1.5 shadow-2xl backdrop-blur-xl">
                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        navigate('/dashboard');
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <span>Dashboard</span>
                      <LayoutDashboard className="h-3.5 w-3.5 opacity-60" />
                    </button>

                    <button
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <span>Language</span>
                      <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                    </button>

                    <div className="my-1 h-[1px] bg-white/10" />

                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        clearSession();
                        window.location.reload();
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-red-500 transition-colors hover:bg-red-500/15"
                    >
                      <span>Logout</span>
                      <LogOut className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <Button
                onClick={() => handleCta('nav')}
                className="rounded-full bg-white px-5 text-sm font-semibold text-[#161616] transition-all hover:bg-white/90 hover:scale-105"
              >
                Login with Discord
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* ── Main Pricing Content ── */}
      <section className="w-full py-14 md:py-24">
        <div className="container mx-auto px-4 md:px-6 2xl:max-w-[1400px]">
          {/* Header Title */}
          <div className="flex flex-col items-center justify-center space-y-4 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-4 py-1.5 text-xs font-medium text-secondary-foreground">
              <SparklesIcon className="h-3.5 w-3.5 text-accent" />
              <span>Transparent & Modular Plans</span>
            </div>
            <div className="space-y-3">
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
                Choose the plan that fits your server
              </h1>
              <p className="mx-auto max-w-[640px] text-muted-foreground md:text-lg">
                Scale your community with the right combination of AI credits, protection, and automation.
              </p>
            </div>
          </div>

          {/* Pricing Grid */}
          <div className="mx-auto mt-14 grid max-w-[1200px] gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={cn(
                  'relative flex flex-col rounded-2xl border bg-card p-7 shadow-sm transition-all duration-200 hover:-translate-y-1',
                  plan.popular
                    ? 'border-primary/50 ring-1 ring-primary/20'
                    : 'border-card-border hover:border-primary/30'
                )}
              >
                {plan.popular && (
                  <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 border-transparent bg-primary px-3 py-0.5 text-xs font-bold text-primary-foreground">
                    Most Popular
                  </Badge>
                )}

                <div className="mb-5 space-y-1.5">
                  <h3 className="text-xl font-bold text-card-foreground">{plan.name}</h3>
                  <p className="min-h-[40px] text-sm leading-relaxed text-muted-foreground">
                    {plan.description}
                  </p>
                </div>

                <div className="mb-6 flex items-baseline gap-1 border-b border-border pb-6">
                  <span className="font-mono text-4xl font-bold text-card-foreground">{plan.price}</span>
                  {plan.period && <span className="text-sm text-muted-foreground">{plan.period}</span>}
                </div>

                <ul className="mb-7 flex flex-1 flex-col gap-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      <span className="text-sm text-card-foreground/80">{feature}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  onClick={() => handleCta(plan.name)}
                  className={cn(
                    'group w-full rounded-full py-5 text-sm font-semibold transition-all',
                    plan.popular
                      ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                      : 'border border-border bg-transparent text-foreground hover:bg-muted'
                  )}
                >
                  <span>{plan.cta}</span>
                  <ArrowRightIcon className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Button>
              </div>
            ))}
          </div>

          {/* ── AI Credits Top-Up Section ── */}
          <div className="mx-auto mt-20 max-w-5xl rounded-2xl border border-border bg-card p-8 md:p-10">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
                <ZapIcon className="h-4 w-4" />
                <span>Instant Top-Up Credits</span>
              </div>
              <h2 className="mt-2 text-2xl font-bold text-card-foreground md:text-3xl">
                Need extra AI credits without upgrading?
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Top up your server balance instantly. Credits roll over and never expire.
              </p>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {topUpPacks.map((pack) => (
                <div
                  key={pack.amount}
                  className={cn(
                    'flex flex-col justify-between rounded-xl border p-5 text-center transition-all',
                    pack.popular
                      ? 'border-primary/40 bg-primary/5'
                      : 'border-border bg-background hover:border-primary/30'
                  )}
                >
                  <div>
                    <div className="text-2xl font-bold text-card-foreground">{pack.amount}</div>
                    <div className="mt-1 text-sm font-semibold text-accent">{pack.credits}</div>
                    <p className="mt-2 text-xs text-muted-foreground">{pack.desc}</p>
                  </div>
                  <Button
                    onClick={() => handleCta('topup')}
                    className="mt-6 w-full rounded-full border border-border bg-transparent text-xs font-semibold text-foreground hover:bg-muted"
                  >
                    Purchase Credits
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* ── FAQs Section ── */}
          <div className="mx-auto mt-20 max-w-3xl">
            <h2 className="text-center text-2xl font-bold text-foreground md:text-3xl">
              Frequently Asked Questions
            </h2>
            <div className="mt-8 space-y-3">
              {faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={idx}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="cursor-pointer rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/30"
                  >
                    <div className="flex items-center justify-between gap-4 font-medium text-card-foreground">
                      <span>{faq.q}</span>
                      <ChevronDownIcon
                        className={cn(
                          'h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200',
                          isOpen && 'rotate-180 text-foreground'
                        )}
                      />
                    </div>
                    {isOpen && (
                      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{faq.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer Assistance */}
          <div className="mt-16 text-center text-sm text-muted-foreground">
            Need help choosing the right plan?{' '}
            <a
              href="https://discord.gg"
              target="_blank"
              rel="noreferrer"
              className="text-accent underline underline-offset-4 hover:text-foreground"
            >
              Talk to our team on Discord
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}