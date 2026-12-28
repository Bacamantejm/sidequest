import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg py-12">
      <Card className="p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-4 font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Page 404
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">We could not find that page</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The quest or link you opened may have been removed or moved somewhere else.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Link href="/">
            <Button className="rounded-xl">Browse Quest Board</Button>
          </Link>
          <Link href="/faq">
            <Button variant="outline" className="rounded-xl">
              Visit FAQ
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
