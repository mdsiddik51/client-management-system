export default function Loading() {
  return (
    <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
      <div className="space-y-6 w-full max-w-sm px-4">
        {/* Logo skeleton */}
        <div className="flex justify-center">
          <div className="h-10 w-32 bg-[#EAE4DD] dark:bg-[#2E2A27] rounded-lg animate-pulse" />
        </div>
        {/* Content skeletons */}
        <div className="space-y-4">
          <div className="h-4 bg-[#EAE4DD] dark:bg-[#2E2A27] rounded-full animate-pulse" />
          <div className="h-4 bg-[#EAE4DD] dark:bg-[#2E2A27] rounded-full animate-pulse w-4/5" />
          <div className="h-4 bg-[#EAE4DD] dark:bg-[#2E2A27] rounded-full animate-pulse w-3/5" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="h-20 bg-[#F3F3F1] dark:bg-[#282523] rounded-xl animate-pulse" />
          <div className="h-20 bg-[#F3F3F1] dark:bg-[#282523] rounded-xl animate-pulse" />
          <div className="h-20 bg-[#F3F3F1] dark:bg-[#282523] rounded-xl animate-pulse" />
          <div className="h-20 bg-[#F3F3F1] dark:bg-[#282523] rounded-xl animate-pulse" />
        </div>
      </div>
    </div>
  );
}
