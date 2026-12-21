import '../platform.css';
import { SessionBridge } from '@/components/platform/SessionBridge';

export default function SaasLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SessionBridge optional />
      {children}
    </>
  );
}
