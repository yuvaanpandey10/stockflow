import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export type ThemePreference = "system" | "light" | "dark";

const THEME_STORAGE_KEY = "stockflow-theme";

type ThemeContextValue = {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemePreference>("system");
  const [preferenceLoaded, setPreferenceLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark" || saved === "system") {
        setTheme(saved);
      }
    } catch {
      // The HTML bootstrap has already applied the system preference.
    } finally {
      setPreferenceLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!preferenceLoaded) return;

    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const activeTheme =
        theme === "system" ? (media.matches ? "dark" : "light") : theme;
      root.setAttribute("data-theme", activeTheme);
      root.style.colorScheme = activeTheme;
      document
        .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
        ?.setAttribute(
          "content",
          getComputedStyle(root).getPropertyValue("--sf-canvas").trim(),
        );
    };

    applyTheme();
    if (theme === "system") media.addEventListener("change", applyTheme);

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Theme still applies for this session when storage is unavailable.
    }

    return () => media.removeEventListener("change", applyTheme);
  }, [theme, preferenceLoaded]);

  const updateTheme = useCallback((next: ThemePreference) => {
    setTheme(next);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme: updateTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

function useThemePreference() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("ThemeSwitcher must be used within ThemeProvider");
  }
  return context;
}

const options: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

function ThemeIcon({
  theme,
  className = "size-5",
}: {
  theme: ThemePreference;
  className?: string;
}) {
  if (theme === "light") {
    return (
      <svg
        aria-hidden="true"
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
      </svg>
    );
  }

  if (theme === "dark") {
    return (
      <svg
        aria-hidden="true"
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />
      </svg>
    );
  }

  return (
    <>
      <svg
        aria-hidden="true"
        className={`hidden md:block ${className}`}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="4" width="18" height="13" rx="2" />
        <path d="M8 21h8m-4-4v4" />
      </svg>
      <svg
        aria-hidden="true"
        className={`hidden md:hidden [@media(max-width:767px)]:[[data-theme=light]_&]:block ${className}`}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
      </svg>
      <svg
        aria-hidden="true"
        className={`hidden md:hidden [@media(max-width:767px)]:[[data-theme=dark]_&]:block ${className}`}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />
      </svg>
    </>
  );
}

export default function ThemeSwitcher() {
  const shouldReduceMotion = useReducedMotion();
  const { theme, setTheme } = useThemePreference();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => buttonRef.current?.focus());
    }
  }, []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !menuRef.current?.contains(target) &&
        !buttonRef.current?.contains(target)
      ) {
        closeMenu(true);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open, closeMenu]);

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const focusedIndex = itemRefs.current.findIndex(
      (item) => item === document.activeElement,
    );
    const current =
      focusedIndex >= 0
        ? focusedIndex
        : options.findIndex((option) => option.value === theme);
    let next = current;

    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
      return;
    }

    if (event.key === "ArrowDown") {
      next = (current + 1) % options.length;
    } else if (event.key === "ArrowUp") {
      next = (current - 1 + options.length) % options.length;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = options.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    itemRefs.current[next]?.focus();
  }

  return (
    <div className="relative z-40 sf-no-print">
      <button
        ref={buttonRef}
        aria-label={`Color theme: ${theme}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="theme-switcher-menu"
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-fg-muted transition hover:bg-surface-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.preventDefault();
            closeMenu(true);
            return;
          }

          if (
            event.key === "ArrowDown" ||
            event.key === "Enter" ||
            event.key === " "
          ) {
            event.preventDefault();
            setOpen(true);
            requestAnimationFrame(() => {
              const selectedIndex = options.findIndex(
                (option) => option.value === theme,
              );
              itemRefs.current[selectedIndex]?.focus();
            });
          }
        }}
        type="button"
      >
        <ThemeIcon theme={theme} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id="theme-switcher-menu"
            ref={menuRef}
            role="menu"
            aria-label="Color theme"
            onKeyDown={handleMenuKeyDown}
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.14,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-44 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-surface-raised p-1.5 text-fg shadow-lg shadow-fg-subtle/20"
          >
            {options.map((option, index) => (
              <button
                key={option.value}
                ref={(element) => {
                  itemRefs.current[index] = element;
                }}
                aria-checked={theme === option.value}
                role="menuitemradio"
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-fg-muted transition hover:bg-surface-muted hover:text-fg focus-visible:bg-surface-muted focus-visible:outline-2 focus-visible:outline-focus-ring"
                onClick={() => {
                  setTheme(option.value);
                  closeMenu(true);
                }}
                tabIndex={theme === option.value ? 0 : -1}
                type="button"
              >
                {option.value === "system" ? (
                  <>
                    <svg
                      aria-hidden="true"
                      className="hidden size-4 md:block"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="4" width="18" height="13" rx="2" />
                      <path d="M8 21h8m-4-4v4" />
                    </svg>
                    <svg
                      aria-hidden="true"
                      className="size-4 md:hidden"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="7" y="2" width="10" height="20" rx="2" />
                      <path d="M11 18h2" />
                    </svg>
                  </>
                ) : (
                  <ThemeIcon theme={option.value} className="size-4" />
                )}
                <span className="flex-1 text-left">{option.label}</span>
                {theme === option.value && (
                  <svg
                    aria-hidden="true"
                    className="size-4 text-link"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                )}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
