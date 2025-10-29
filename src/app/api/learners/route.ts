import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');
    const skip = searchParams.get('skip') ?? '0';
    const limit = searchParams.get('limit') ?? '100';

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🔄 [SERVER] Learners API Called');
    console.log('📍 Request URL:', request.url);
    console.log('📧 Email:', email);

    if (!email) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      );
    }

    const baseUrl = 'https://courses.acadxl.com';
    const query = encodeURIComponent(JSON.stringify({ email }));

    const apiUrlPrimary = `${baseUrl}/t/api/public/v1/learners?mid=acadxl1719&key=643c9714-0860-4623-a687-68361ee8eb9c&skip=${skip}&limit=${limit}&query=${query}`;
    const apiUrlFallback = `${baseUrl}/public/v1/learners?mid=acadxl1719&key=643c9714-0860-4623-a687-68361ee8eb9c&skip=${skip}&limit=${limit}&query=${query}`;

    console.log('🌐 [SERVER] External API URL (primary):', apiUrlPrimary);
    console.log('🌐 [SERVER] External API URL (fallback):', apiUrlFallback);

    let response = await fetch(apiUrlPrimary, { method: 'GET' });
    console.log('📡 [SERVER] Primary Response Status:', response.status, response.statusText);
    if (!response.ok) {
      const body = await response.text();
      console.warn('⚠️ [SERVER] Primary failed. Body:', body);
      response = await fetch(apiUrlFallback, { method: 'GET' });
      console.log('📡 [SERVER] Fallback Response Status:', response.status, response.statusText);
      if (!response.ok) {
        const fb = await response.text();
        console.error('❌ [SERVER] Fallback failed. Body:', fb);
        return new NextResponse(fb || 'Upstream error', {
          status: response.status,
          headers: { 'Content-Type': response.headers.get('content-type') || 'text/plain' }
        });
      }
    }

    const data = await response.json().catch(async () => {
      const text = await response.text();
      return { raw: text };
    });

    console.log('✅ [SERVER] Learners data fetched. Keys:', Object.keys(data));
    console.log('📊 [SERVER] Count:', Array.isArray((data as any).data) ? (data as any).data.length : 0);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    return NextResponse.json(data, { status: 200 });
  } catch (error: any) {
    console.error('\n❌ [SERVER] ERROR in Learners API');
    console.error('Error Message:', error.message);
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    return NextResponse.json({ error: 'Failed to fetch learners', message: error.message }, { status: 500 });
  }
}


