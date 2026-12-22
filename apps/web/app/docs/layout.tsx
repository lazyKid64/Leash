import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { RootProvider } from "fumadocs-ui/provider/next";
import { Logo } from "@/components/Logo";
import { source } from "@/lib/source";

const REPO = "https://github.com/lazyKid64/Leash";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <RootProvider theme={{ enabled: false }}>
      <div className="leash-docs min-h-screen bg-[#010101] text-white">
        <DocsLayout
          tree={source.getPageTree()}
          nav={{
            title: (
              <span className="docs-brand flex items-center gap-2 font-medium tracking-[-0.02em] text-white">
                <Logo light size={22} />
                leash docs
              </span>
            ),
            url: "/docs",
          }}
          links={[
            { text: "Open the app", url: "/app" },
            { text: "View on GitHub", url: REPO, external: true },
          ]}
          themeSwitch={{ enabled: false }}
        >
          {children}
        </DocsLayout>
      </div>
    </RootProvider>
  );
}
