import {
  Camera,
  Code2,
  Compass,
  Globe,
  Mail,
  Music2,
  ShoppingBag,
  Terminal,
  Video,
} from 'lucide-react';
import type { SiteLinkIcon, SocialPlatform } from '../types/bio';

export function SocialPlatformIcon({
  platform,
  className = 'w-5 h-5',
}: {
  platform: SocialPlatform;
  className?: string;
}) {
  switch (platform) {
    case 'discord':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
        </svg>
      );
    case 'github':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 .5C5.648.5.5 5.648.5 12c0 5.084 3.292 9.387 7.86 10.908.575.106.785-.25.785-.556 0-.274-.01-1-.015-1.963-3.197.694-3.872-1.541-3.872-1.541-.523-1.328-1.277-1.681-1.277-1.681-1.044-.714.079-.699.079-.699 1.154.081 1.762 1.185 1.762 1.185 1.026 1.758 2.691 1.25 3.347.956.104-.743.402-1.25.731-1.538-2.553-.29-5.238-1.276-5.238-5.68 0-1.255.448-2.281 1.184-3.085-.119-.29-.513-1.459.112-3.042 0 0 .966-.309 3.163 1.178a11.02 11.02 0 0 1 2.88-.387c.977.004 1.961.132 2.88.387 2.196-1.487 3.16-1.178 3.16-1.178.627 1.583.233 2.752.114 3.042.737.804 1.182 1.83 1.182 3.085 0 4.415-2.689 5.387-5.25 5.672.413.356.78 1.057.78 2.131 0 1.538-.014 2.779-.014 3.157 0 .309.208.668.791.555C20.212 21.383 23.5 17.081 23.5 12 23.5 5.648 18.352.5 12 .5z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5zm9.45 1.4a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z" />
        </svg>
      );
    case 'x':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'twitch':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M4.265 3 3 6.236v13.223h4.502V22h2.531l2.532-2.541h3.797L21 14.805V3H4.265zm14.906 10.97-2.812 2.825h-4.502l-2.532 2.541v-2.54H5.812V4.694h13.359v9.276zM15.8 7.522h1.688v4.518H15.8V7.522zm-4.502 0h1.688v4.518h-1.688V7.522z" />
        </svg>
      );
    case 'spotify':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12S6.2 22.5 12 22.5 22.5 17.8 22.5 12 17.8 1.5 12 1.5zm4.81 15.14a.75.75 0 0 1-1.03.25c-2.82-1.72-6.37-2.11-10.55-1.16a.75.75 0 0 1-.33-1.46c4.57-1.04 8.49-.6 11.66 1.34.35.22.47.68.25 1.03zm1.28-2.86a.94.94 0 0 1-1.29.31c-3.23-1.99-8.15-2.56-11.96-1.4a.94.94 0 0 1-.55-1.8c4.36-1.32 9.78-.68 13.49 1.6.44.27.58.85.31 1.29zm.11-2.97c-3.87-2.3-10.26-2.51-13.96-1.39a1.12 1.12 0 1 1-.65-2.15c4.25-1.29 11.31-1.04 15.76 1.6a1.12 1.12 0 0 1-1.15 1.94z" />
        </svg>
      );
    case 'soundcloud':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M11.56 8.87V17h8.76c1.54 0 2.68-1.1 2.68-2.61 0-1.45-1.14-2.57-2.6-2.6-.22-2.25-2.06-3.97-4.38-3.97-1.04 0-2.02.37-2.78 1.03-.42.36-.73.79-.95 1.27-.24-.09-.49-.13-.73-.25zM9.8 9.93V17h.95V9.65c-.33.04-.65.14-.95.28zm-1.85 1.44V17h.95v-5.73c-.33-.02-.65.02-.95.1zm-1.84.85V17h.95v-4.96c-.34.04-.65.1-.95.18zm-1.84.9V17h.95v-3.99c-.34.04-.66.08-.95.11zM2.43 14.3V17h.95v-2.8c-.35.03-.67.07-.95.1z" />
        </svg>
      );
    case 'steam':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M11.98 2a10 10 0 0 0-9.9 8.63l5.33 2.2a2.95 2.95 0 0 1 1.67-.51l2.38-3.45v-.05a3.94 3.94 0 1 1 3.94 3.94h-.09l-3.39 2.42a2.96 2.96 0 0 1-5.89.38l-3.79-1.57A10 10 0 1 0 11.98 2zm-3.15 14.36-1.23-.51a2.22 2.22 0 1 0 2.38-2.92l1.28.53a1.64 1.64 0 1 1-1.26 3.02l-1.17-.12zm6.59-5.08a2.63 2.63 0 1 0 0-5.26 2.63 2.63 0 0 0 0 5.26z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2 6.34 6.34 0 0 0 9.49 21.54a6.34 6.34 0 0 0 6.34-6.34V8.73a8.16 8.16 0 0 0 4.76 1.52V6.81a4.85 4.85 0 0 1-1-.12z" />
        </svg>
      );
    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M21.9 4.66 18.8 19.27c-.23 1.04-.84 1.3-1.7.81l-4.7-3.47-2.27 2.18c-.25.25-.46.46-.95.46l.34-4.79 8.72-7.88c.38-.34-.08-.52-.59-.19L6.87 13.17l-4.64-1.45c-1.01-.31-1.03-1.01.21-1.5l18.14-6.99c.84-.3 1.57.2 1.32 1.43z" />
        </svg>
      );
    case 'email':
      return <Mail className={className} aria-hidden="true" />;
  }
}

export function SiteLinkBadgeIcon({
  icon,
  className = 'w-4 h-4',
}: {
  icon: SiteLinkIcon;
  className?: string;
}) {
  switch (icon) {
    case 'code':
      return <Code2 className={className} aria-hidden="true" />;
    case 'music':
      return <Music2 className={className} aria-hidden="true" />;
    case 'video':
      return <Video className={className} aria-hidden="true" />;
    case 'bag':
      return <ShoppingBag className={className} aria-hidden="true" />;
    case 'terminal':
      return <Terminal className={className} aria-hidden="true" />;
    case 'camera':
      return <Camera className={className} aria-hidden="true" />;
    case 'compass':
      return <Compass className={className} aria-hidden="true" />;
    case 'globe':
    default:
      return <Globe className={className} aria-hidden="true" />;
  }
}
