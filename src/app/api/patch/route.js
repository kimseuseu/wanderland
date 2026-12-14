import { NextResponse } from 'next/server';
import { getCurrentPatch } from '@/lib/patchSource';

export const revalidate = 1800;

// 지금 게임 버전 (Steam 공식 공지 기준)
export async function GET() {
  const version = await getCurrentPatch();
  return NextResponse.json({ version });
}
