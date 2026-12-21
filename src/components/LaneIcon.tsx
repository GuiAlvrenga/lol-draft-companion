import type { Lane } from '../../shared/types'

/** Ícones simplificados das rotas (desenho próprio, no estilo do mapa). */
export function LaneIcon({ lane, size = 14, className = '' }: { lane: Lane; size?: number; className?: string }) {
  const common = { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', className, 'aria-hidden': true } as const
  switch (lane) {
    case 'TOP':
      return (
        <svg {...common}>
          <path d="M2 14V2h12" stroke="currentColor" strokeWidth="2" />
          <rect x="6" y="6" width="4" height="4" fill="currentColor" opacity=".45" />
        </svg>
      )
    case 'MIDDLE':
      return (
        <svg {...common}>
          <path d="M3 13L13 3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M2 6V2h4M14 10v4h-4" stroke="currentColor" strokeWidth="1.4" opacity=".45" />
        </svg>
      )
    case 'BOTTOM':
      return (
        <svg {...common}>
          <path d="M2 14h12V2" stroke="currentColor" strokeWidth="2" />
          <rect x="6" y="6" width="4" height="4" fill="currentColor" opacity=".45" />
        </svg>
      )
    case 'JUNGLE':
      return (
        <svg {...common}>
          <path d="M5 2c0 5 1 8 3 12M11 2c0 5-1 8-3 12M2 6c2 2 3 4 4 7M14 6c-2 2-3 4-4 7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )
    case 'UTILITY':
      return (
        <svg {...common}>
          <path d="M8 2l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V4l5-2z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      )
  }
}
