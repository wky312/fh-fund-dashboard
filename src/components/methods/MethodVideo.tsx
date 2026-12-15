import CopyLinks from "./CopyLinks";

/** 介紹影片：按了才載入（preload=metadata）；附封面與時間 */
export default function MethodVideo({ src, poster, length, title }: { src: string; poster: string; length: string; title: string }) {
  return (
    <figure className="flex flex-col gap-2">
      <video controls playsInline preload="metadata" poster={poster} aria-label={title} className="aspect-video w-full bg-black">
        <source src={src} type="video/mp4" />
        您的瀏覽器不支援影片播放。
      </video>
      <figcaption className="text-xs text-t3">{title}　約 {length}，有配音與字幕。<CopyLinks src={src} /></figcaption>
    </figure>
  );
}
