'use client';

import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { UserProfile } from '../store/useChatStore';

const getStoredUser = (): UserProfile | null => {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('user');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
};

export default function UserProfilePopup() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [userPhoto, setUserPhoto] = useState<string | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  const { logout } = useAuth();

  useEffect(() => {
    setUser(getStoredUser());
    if (typeof window !== 'undefined') {
      setUserPhoto(localStorage.getItem('userPhoto'));
    }
  }, []);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleLogout = async () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('userPhoto');
    }
    await logout();
    router.replace('/login');
  };

  const handleChangePhoto = () => {
    document.getElementById('photo-upload')?.click();
  };

  const handlePhotoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result === 'string') {
        localStorage.setItem('userPhoto', result);
        setUserPhoto(result);
        setOpen(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
    : 'U';

  return (
    <div ref={popupRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        style={{
          width: 38,
          height: 38,
          borderRadius: '50%',
          background: '#c96a1e',
          border: 'none',
          cursor: 'pointer',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'white',
          fontWeight: 'bold',
          fontSize: 14
        }}
        aria-label="Open profile"
      >
        {userPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={userPhoto}
            alt="Profile"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          initials
        )}
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            bottom: 50,
            left: 0,
            width: 300,
            background: '#1e1e1e',
            borderRadius: 16,
            boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
            padding: '20px',
            zIndex: 1000,
            border: '1px solid #333'
          }}
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              background: 'none',
              border: 'none',
              color: '#aaa',
              fontSize: 20,
              cursor: 'pointer'
            }}
          >
            ✕
          </button>

          <p style={{ color: '#aaa', fontSize: 13, textAlign: 'center', margin: '0 0 16px' }}>
            {user?.email || 'No email available'}
          </p>

          <div
            style={{
              textAlign: 'center',
              marginBottom: 12,
              position: 'relative',
              display: 'inline-block',
              left: '50%',
              transform: 'translateX(-50%)'
            }}
          >
            <div
              style={{
                width: 80,
                height: 80,
                borderRadius: '50%',
                background: '#c96a1e',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 28,
                color: 'white',
                fontWeight: 'bold',
                margin: '0 auto'
              }}
            >
              {userPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={userPhoto}
                  alt="Avatar"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                initials
              )}
            </div>
            <button
              type="button"
              onClick={handleChangePhoto}
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: 26,
                height: 26,
                borderRadius: '50%',
                background: '#444',
                border: '2px solid #1e1e1e',
                cursor: 'pointer',
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white'
              }}
            >
              📷
            </button>
            <input
              id="photo-upload"
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handlePhotoChange}
            />
          </div>

          <h3 style={{ color: 'white', textAlign: 'center', margin: '8px 0 4px', fontSize: 18 }}>
            Hi, {user?.name?.split(' ')[0] || 'there'}!
          </h3>

          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <button
              type="button"
              style={{
                background: 'none',
                border: '1px solid #555',
                color: '#ddd',
                padding: '8px 20px',
                borderRadius: 20,
                cursor: 'pointer',
                fontSize: 13
              }}
            >
              Manage your Account
            </button>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid #333', margin: '0 0 16px' }} />

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => {
                handleLogout();
                router.push('/login?mode=register');
              }}
              style={{
                flex: 1,
                background: '#2a2a2a',
                border: '1px solid #444',
                color: '#ddd',
                padding: '10px',
                borderRadius: 20,
                cursor: 'pointer',
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6
              }}
            >
              + Add account
            </button>
            <button
              type="button"
              onClick={handleLogout}
              style={{
                flex: 1,
                background: '#2a2a2a',
                border: '1px solid #444',
                color: '#ddd',
                padding: '10px',
                borderRadius: 20,
                cursor: 'pointer',
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6
              }}
            >
              ↪ Sign out
            </button>
          </div>

          <p style={{ color: '#666', fontSize: 11, textAlign: 'center', marginTop: 16 }}>
            Privacy Policy • Terms
          </p>
        </div>
      )}
    </div>
  );
}
