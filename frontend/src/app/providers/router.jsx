import { Routes, Route, Navigate } from 'react-router-dom';
import { Header } from '@/widgets/header/ui/Header';
import { HomePage } from '@/pages/home';
import { LoginPage } from '@/pages/login';
import { RegisterPage } from '@/pages/register';
import { VerifyEmailPage } from '@/pages/verify-email';
import { ProfilePage } from '@/pages/profile';
import { ProfileSetupPage } from '@/pages/profile-setup';
import { ConnectionsPage } from '@/pages/connections';
import { CreatePage } from '@/pages/create';
import { ArtPage } from '@/pages/art';
import { NotFoundPage } from '@/pages/not-found';
import { SettingsPage } from '@/pages/settings';
import { ForgotPasswordPage, ResetPasswordPage } from '@/pages/password-recovery';

function AppLayout({ children }) {
  return <><Header />{children}</>;
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<AppLayout><HomePage /></AppLayout>} />
      <Route path="/login" element={<AppLayout><LoginPage /></AppLayout>} />
      <Route path="/register" element={<AppLayout><RegisterPage /></AppLayout>} />
      <Route path="/verify-email" element={<AppLayout><VerifyEmailPage /></AppLayout>} />
      <Route path="/profile-setup" element={<AppLayout><ProfileSetupPage /></AppLayout>} />
      <Route path="/settings" element={<AppLayout><SettingsPage /></AppLayout>} />
      <Route path="/forgot-password" element={<AppLayout><ForgotPasswordPage /></AppLayout>} />
      <Route path="/reset-password" element={<AppLayout><ResetPasswordPage /></AppLayout>} />
      <Route path="/profile/:username" element={<AppLayout><ProfilePage /></AppLayout>} />
      <Route path="/profile/:username/connections" element={<AppLayout><ConnectionsPage /></AppLayout>} />
      <Route path="/create" element={<AppLayout><CreatePage /></AppLayout>} />
      <Route path="/art/:artId" element={<AppLayout><ArtPage /></AppLayout>} />
      <Route path="/collections" element={<AppLayout><main className="placeholder-page"><h1>Коллекции</h1><p>Этот раздел добавим следующим этапом.</p></main></AppLayout>} />
      <Route path="/404" element={<AppLayout><NotFoundPage /></AppLayout>} />
      <Route path="*" element={<Navigate to="/404" replace />} />
    </Routes>
  );
}
