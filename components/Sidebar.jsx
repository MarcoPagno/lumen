import NavMenu from "components/NavMenu.jsx";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "src/components/ui/sheet";

export default function Sidebar({ isOpen, onClose, isDark, onToggleDark }) {
  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent
        side="left"
        className="w-72 gap-0 p-0"
        aria-describedby={undefined}
      >
        <SheetHeader className="border-b border-border p-4">
          <SheetTitle className="text-lg font-semibold">Lumen</SheetTitle>
        </SheetHeader>
        <NavMenu
          isDark={isDark}
          onToggleDark={onToggleDark}
          onNavigate={onClose}
        />
      </SheetContent>
    </Sheet>
  );
}
