import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const testId = searchParams.get('testId');
    
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🔄 [SERVER] Test Reports API Called');
    console.log('📍 Request URL:', request.url);
    console.log('🆔 Test ID Received:', testId);
    
    if (!testId) {
      console.log('❌ [SERVER] No Test ID provided');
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
    
    console.log('🌐 [SERVER] External API URL (primary):', apiUrlPrimary);
    console.log('🌐 [SERVER] External API URL (fallback):', apiUrlFallback);
    console.log('📡 [SERVER] Making fetch request (primary)...');
    
    let response = await fetch(apiUrlPrimary, { method: 'GET' });
    console.log('📡 [SERVER] Primary Response Status:', response.status, response.statusText);
    
    if (!response.ok) {
      const errorBody = await response.text();
      console.warn('⚠️ [SERVER] Primary endpoint failed. Body:', errorBody);
      console.log('📡 [SERVER] Trying fallback endpoint...');
      response = await fetch(apiUrlFallback, { method: 'GET' });
      console.log('📡 [SERVER] Fallback Response Status:', response.status, response.statusText);
      if (!response.ok) {
        const fbBody = await response.text();
        console.error('❌ [SERVER] Fallback endpoint failed. Body:', fbBody);
        // Propagate upstream status and body to client for visibility
        return new NextResponse(fbBody || 'Upstream error', {
          status: response.status,
          headers: { 'Content-Type': response.headers.get('content-type') || 'text/plain' }
        });
      }
    }
    
    const data = await response.json().catch(async () => {
      const text = await response.text();
      console.warn('⚠️ [SERVER] Non-JSON response, returning as text');
      return { raw: text };
    });
    
    console.log('✅ [SERVER] Reports data received successfully');
    console.log('📊 [SERVER] Response Type:', typeof data);
    console.log('📊 [SERVER] Response Keys:', Object.keys(data));
    console.log('📊 [SERVER] Has data property?', !!data.data);
    console.log('📊 [SERVER] data.data is Array?', Array.isArray(data.data));
    console.log('📊 [SERVER] Total Reports Count:', data?.data?.length || 0);
    console.log('📦 [SERVER] Full Response Data:', JSON.stringify(data, null, 2));
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    return NextResponse.json(data, { status: 200 });
  } catch (error: any) {
    console.error('\n❌ [SERVER] ERROR in Test Reports API');
    console.error('Error Type:', error.constructor.name);
    console.error('Error Message:', error.message);
    console.error('Error Stack:', error.stack);
    console.error('Full Error:', error);
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    return NextResponse.json(
      { error: 'Failed to fetch test reports', message: error.message },
      { status: 500 }
    );
  }
}

