import React, { useRef, useEffect } from 'react';

interface AnimatedIllustrationProps {
  src: string;
  className?: string;
  width?: number | string;
  height?: number | string;
  autoplay?: boolean;
  loop?: boolean;
  muted?: boolean;
  playsInline?: boolean;
  style?: React.CSSProperties;
}

const AnimatedIllustration: React.FC<AnimatedIllustrationProps> = ({
  src,
  className = "",
  width = "100%",
  height = "auto",
  autoplay = true,
  loop = true,
  muted = true,
  playsInline = true,
  style,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = muted;        // Important for autoplay
    video.playsInline = playsInline;

    // Force play if autoplay is true
    if (autoplay) {
      video.play().catch((err) => {
        console.warn("Autoplay prevented:", err);
      });
    }
  }, [autoplay, muted, playsInline]);

  return (
    <video
      ref={videoRef}
      src={src}
      width={width}
      height={height}
      autoPlay={autoplay}
      loop={loop}
      muted={muted}
      playsInline={playsInline}
      className={className}
      style={style}
      // Optional: Remove default video controls
      controls={false}
    >
      Your browser does not support the video tag.
    </video>
  );
};

export default AnimatedIllustration;