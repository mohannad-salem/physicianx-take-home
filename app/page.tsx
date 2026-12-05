import { ThemeSwitch } from "@/components/theme-switch";
import { UploadScreen } from "@/components/upload-screen";

export default function Home() {
  return (
    <main>
      <header className="flex items-center gap-3 px-7 py-3.5 max-[900px]:px-4">
        <span className="text-[22px] font-extralight tracking-[0.02em]">Your profile</span>
        <span className="flex-1" />
        <ThemeSwitch />
      </header>
      <UploadScreen />
    </main>
  );
}
