import { ImageResponse } from 'next/og';

export const size = { width: 32, height: 32 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0F1419',
          borderRadius: '7px',
          border: '2px solid #F59E0B',
        }}
      >
        <div
          style={{
            color: '#F59E0B',
            fontSize: 20,
            fontWeight: 800,
            lineHeight: 1,
          }}
        >
          D
        </div>
      </div>
    ),
    { ...size }
  );
}
