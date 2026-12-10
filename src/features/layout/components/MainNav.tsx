import { Button } from "@/components/ui/button";
import { Link } from "@/components/ui/link";
import type { NavLink } from "@/features/layout/config";
import { cn } from "@/lib/utils";

function MainNav({
  links,
  className,
}: {
  links: NavLink[];
  className?: string;
}) {
  return (
    <nav aria-label="Main" className={cn("flex items-center", className)}>
      {links.map((link) => (
        <Button
          key={link.href}
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href={link.href} />}
        >
          {link.label}
        </Button>
      ))}
    </nav>
  );
}

export { MainNav };
