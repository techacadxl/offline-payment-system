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
    
    const baseUrl = 'https://courses.acadxl.com';
    const skip = searchParams.get('skip') ?? '0';
    const limit = searchParams.get('limit') ?? '100';
    
    // Try with /t/api prefix first (matches the quizzes list endpoint prefix)
    const apiUrlPrimary = `${baseUrl}/t/api/public/v1/quizzes/${testId}/reports?mid=acadxl1719&key=643c9714-0860-4623-a687-68361ee8eb9c&skip=${skip}&limit=${limit}`;
    // Fallback without /t/api
    const apiUrlFallback = `${baseUrl}/public/v1/quizzes/${testId}/reports?mid=acadxl1719&key=643c9714-0860-4623-a687-68361ee8eb9c&skip=${skip}&limit=${limit}`;
    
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

