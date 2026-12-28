import { useEffect, useState } from 'react';

export function useViewportLayout() {
  const [size, setSize] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  useEffect(() => {
    const onResize = () => {
      setSize({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isMobile = size.width < 768;
  const isTablet = size.width >= 768 && size.width < 1100;
  return { ...size, isMobile, isTablet, isDesktop: !isMobile };
}
