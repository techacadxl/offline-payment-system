import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://courses.acadxl.com';
    const mid = process.env.NEXT_PUBLIC_API_MID;
    const key = process.env.NEXT_PUBLIC_API_KEY;
    
    if (!mid || !key) {
      console.error('❌ [Server] Missing environment variables: NEXT_PUBLIC_API_MID or NEXT_PUBLIC_API_KEY');
      return NextResponse.json(
        { error: 'Missing API configuration' },
        { status: 500 }
      );
    }
    
    const apiUrl = `${baseUrl}/t/api/public/v3/products/quizzes?mid=${mid}&key=${key}&skip=0&limit=100&productIds=68dd0e4ba1a889670a789eef`;
    
    console.log('🔄 [Server] Fetching tests from AcadXL API...');
    console.log('📍 [Server] API URL:', apiUrl);
    console.log('📦 [Server] Quizzes URL breakdown:');
    console.log('   - Endpoint: /t/api/public/v3/products/quizzes');
    console.log('   - MID:', mid);
    console.log('   - Key:', key ? `${key.substring(0, 8)}...` : 'NOT SET');
    console.log('   - ProductIds: 68dd0e4ba1a889670a789eef');
    console.log('   - Skip: 0, Limit: 100');
    
    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });
    
    if (!response.ok) {
      throw new Error(`API Error: ${response.status} - ${response.statusText}`);
    }
    
    const data = await response.json();
    console.log('✅ [Server] Tests Data fetched successfully');
    console.log('📊 [Server] Total Tests Found:', data?.data?.length || 0);
    
    return NextResponse.json(data, { status: 200 });
  } catch (error: any) {
    console.error('❌ [Server] Error fetching tests:', error);
    return NextResponse.json(
      { error: 'Failed to fetch tests', message: error.message },
      { status: 500 }
    );
  }
}

