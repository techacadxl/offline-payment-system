import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const baseUrl = 'https://courses.acadxl.com';
    const apiUrl = `${baseUrl}/t/api/public/v3/products/quizzes?mid=acadxl1719&key=643c9714-0860-4623-a687-68361ee8eb9c&skip=0&limit=100&productIds=68dd0e4ba1a889670a789eef`;
    
    console.log('🔄 [Server] Fetching tests from AcadXL API...');
    console.log('📍 [Server] API URL:', apiUrl);
    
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

