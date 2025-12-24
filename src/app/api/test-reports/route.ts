import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const testId = searchParams.get('testId');
    
    if (!testId) {
      return NextResponse.json(
        { error: 'Test ID is required' },
        { status: 400 }
      );
    }
    
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://courses.acadxl.com';
    const mid = process.env.NEXT_PUBLIC_API_MID;
    const key = process.env.NEXT_PUBLIC_API_KEY;
    const skip = searchParams.get('skip') ?? '0';
    const limit = searchParams.get('limit') ?? '100';
    
    if (!mid || !key) {
      console.error('❌ [Server] Missing environment variables: NEXT_PUBLIC_API_MID or NEXT_PUBLIC_API_KEY');
      return NextResponse.json(
        { error: 'Missing API configuration' },
        { status: 500 }
      );
    }
    
    // Try with /t/api prefix first (matches the quizzes list endpoint prefix)
    const apiUrlPrimary = `${baseUrl}/t/api/public/v1/quizzes/${testId}/reports?mid=${mid}&key=${key}&skip=${skip}&limit=${limit}`;
    // Fallback without /t/api (this is the correct format as per user)
    const apiUrlFallback = `${baseUrl}/public/v1/quizzes/${testId}/reports?mid=${mid}&key=${key}&skip=${skip}&limit=${limit}`;
    
    console.log('🌐 [SERVER] Test Reports URL (primary):', apiUrlPrimary);
    console.log('🌐 [SERVER] Test Reports URL (fallback):', apiUrlFallback);
    console.log('📊 [SERVER] Reports URL breakdown:');
    console.log('   - Endpoint: /public/v1/quizzes/' + testId + '/reports');
    console.log('   - Test/Quiz ID:', testId);
    console.log('   - MID:', mid);
    console.log('   - Key:', key ? `${key.substring(0, 8)}...` : 'NOT SET');
    console.log('   - Skip:', skip, ', Limit:', limit);
    
    let response = await fetch(apiUrlPrimary, { method: 'GET' });
    
    if (!response.ok) {
      const errorBody = await response.text();
      response = await fetch(apiUrlFallback, { method: 'GET' });
      if (!response.ok) {
        const fbBody = await response.text();
        // Propagate upstream status and body to client for visibility
        return new NextResponse(fbBody || 'Upstream error', {
          status: response.status,
          headers: { 'Content-Type': response.headers.get('content-type') || 'text/plain' }
        });
      }
    }
    
    const data = await response.json().catch(async () => {
      const text = await response.text();
      return { raw: text };
    });
    
    return NextResponse.json(data, { status: 200 });
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to fetch test reports', message: error.message },
      { status: 500 }
    );
  }
}

