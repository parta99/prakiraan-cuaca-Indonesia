import { useState } from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Moon,
  Sun,
} from 'lucide-react';
import { formatBmkgIconUrl } from '../utils/weather';

interface WeatherIconProps {
  src?: string | null;
  desc: string;
  isNight?: boolean;
  className?: string;
  size?: number;
}

export function WeatherIcon({
  src,
  desc,
  isNight = false,
  className = '',
  size = 48,
}: WeatherIconProps) {
  const [failed, setFailed] = useState(false);
  const encodedSrc = formatBmkgIconUrl(src);

  if (encodedSrc && !failed) {
    return (
      <img
        src={encodedSrc}
        alt={desc}
        width={size}
        height={size}
        className={`bmkg-weather-icon ${className}`}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  const lower = desc.toLowerCase();
  if (lower.includes('petir')) {
    return <CloudLightning size={size} className={className} aria-label={desc} />;
  }
  if (lower.includes('hujan lebat') || lower.includes('hujan sedang')) {
    return <CloudRain size={size} className={className} aria-label={desc} />;
  }
  if (lower.includes('hujan')) {
    return <CloudDrizzle size={size} className={className} aria-label={desc} />;
  }
  if (lower.includes('kabut') || lower.includes('asap') || lower.includes('kabur')) {
    return <CloudFog size={size} className={className} aria-label={desc} />;
  }
  if (lower.includes('cerah berawan')) {
    return <CloudSun size={size} className={className} aria-label={desc} />;
  }
  if (lower.includes('berawan')) {
    return <Cloud size={size} className={className} aria-label={desc} />;
  }
  if (isNight) {
    return <Moon size={size} className={className} aria-label={desc} />;
  }
  return <Sun size={size} className={className} aria-label={desc} />;
}
