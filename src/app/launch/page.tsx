import { redirect } from 'next/navigation';

export default function LaunchPage() {
  // Human launches are disabled - bots only
  redirect('/');
}
