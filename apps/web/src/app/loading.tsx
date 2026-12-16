import { BrandLoader } from "@/components/splash-loader";

export default function Loading() {
  return (
    <div className="flex min-h-[50dvh] items-center justify-center py-16">
      <BrandLoader />
    </div>
  );
}
