import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ email: string }> | { email: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const email = decodeURIComponent(resolvedParams.email);
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId') || '694388096701e9218b635afb'; // Default QET Product ID
    
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🔄 [SERVER] Student QET API Called');
    console.log('📧 Email:', email);
    console.log('📦 Product ID:', productId);

    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
    const mid = process.env.NEXT_PUBLIC_API_MID;
    const key = process.env.NEXT_PUBLIC_API_KEY;

    if (!baseUrl || !mid || !key) {
      console.error('❌ [SERVER] Missing environment variables');
      return NextResponse.json(
        { error: 'Missing API configuration' },
        { status: 500 }
      );
    }

    // 1. Fetch learner data
    const queryJson = JSON.stringify({ email: email });
    const encodedQuery = encodeURIComponent(queryJson);
    
    console.log('📝 [SERVER] Query JSON:', queryJson);
    console.log('🔐 [SERVER] Encoded Query:', encodedQuery);
    
    const learnersUrl = `${baseUrl}/public/v2/learners?mid=${mid}&key=${key}&skip=0&limit=1&courseInfo=true&query=${encodedQuery}`;
    
    console.log('🌐 [SERVER] ============================================');
    console.log('🌐 [SERVER] STEP 1: Fetching Learner Data');
    console.log('🌐 [SERVER] ============================================');
    console.log('🌐 [SERVER] Full URL:', learnersUrl);
    console.log('🌐 [SERVER] URL Breakdown:');
    console.log('   - Base URL:', baseUrl);
    console.log('   - Endpoint: /public/v2/learners');
    console.log('   - MID:', mid);
    console.log('   - Key:', key ? `${key.substring(0, 8)}...` : 'NOT SET');
    console.log('   - Query:', encodedQuery);
    console.log('📡 [SERVER] Making API call to Learner API...');
    
    const learnersResponse = await fetch(learnersUrl);
    
    console.log('📥 [SERVER] Learner API Response Status:', learnersResponse.status, learnersResponse.statusText);
    console.log('📥 [SERVER] Response OK:', learnersResponse.ok);
    
    if (!learnersResponse.ok) {
      const errorText = await learnersResponse.text();
      console.error('❌ [SERVER] Failed to fetch learner data');
      console.error('❌ [SERVER] Status:', learnersResponse.status);
      console.error('❌ [SERVER] Error Response:', errorText);
      return NextResponse.json(
        { error: 'Failed to fetch learner data', status: learnersResponse.status },
        { status: learnersResponse.status }
      );
    }

    const learnersData = await learnersResponse.json();
    console.log('✅ [SERVER] Learner API Response Data:', JSON.stringify(learnersData, null, 2));
    
    const learner = learnersData?.data?.[0];
    
    if (!learner) {
      console.log('⚠️ [SERVER] No learner found for email:', email);
      console.log('📊 [SERVER] Response data:', JSON.stringify(learnersData, null, 2));
      return NextResponse.json(
        { error: 'Student not found', email },
        { status: 404 }
      );
    }

    const userId = learner.id;
    console.log('✅ [SERVER] Learner found successfully!');
    console.log('👤 [SERVER] User ID:', userId);
    console.log('👤 [SERVER] Learner Name:', learner.name);
    console.log('👤 [SERVER] Learner Email:', learner.email);
    console.log('👤 [SERVER] Learner Mobile:', learner.mobile);

    // 2. Fetch quizzes
    const quizzesUrl = `${baseUrl}/t/api/public/v3/products/quizzes?mid=${mid}&key=${key}&skip=0&limit=100&productIds=${productId}`;
    
    console.log('\n🌐 [SERVER] ============================================');
    console.log('🌐 [SERVER] STEP 2: Fetching Quizzes');
    console.log('🌐 [SERVER] ============================================');
    console.log('🌐 [SERVER] Quizzes URL:', quizzesUrl);
    console.log('📦 [SERVER] URL Breakdown:');
    console.log('   - Endpoint: /t/api/public/v3/products/quizzes');
    console.log('   - MID:', mid);
    console.log('   - Key:', key ? `${key.substring(0, 8)}...` : 'NOT SET');
    console.log('   - ProductIds:', productId);
    console.log('   - Skip: 0, Limit: 100');
    console.log('📡 [SERVER] Making API call to Quizzes API...');
    
    const quizzesResponse = await fetch(quizzesUrl);
    
    console.log('📥 [SERVER] Quizzes API Response Status:', quizzesResponse.status, quizzesResponse.statusText);
    console.log('📥 [SERVER] Response OK:', quizzesResponse.ok);
    
    if (!quizzesResponse.ok) {
      const errorText = await quizzesResponse.text();
      console.error('❌ [SERVER] Failed to fetch quizzes');
      console.error('❌ [SERVER] Status:', quizzesResponse.status);
      console.error('❌ [SERVER] Error Response:', errorText);
      return NextResponse.json(
        { error: 'Failed to fetch quizzes', status: quizzesResponse.status },
        { status: quizzesResponse.status }
      );
    }

    const quizzesData = await quizzesResponse.json();
    console.log('✅ [SERVER] Quizzes API Response:', JSON.stringify(quizzesData, null, 2));
    
    const quizzes = quizzesData?.data || [];
    
    console.log('✅ [SERVER] Found', quizzes.length, 'quizzes');
    console.log('📋 [SERVER] Quizzes List:', JSON.stringify(quizzes.map((q: any) => ({ id: q.id, title: q.title, name: q.name })), null, 2));
    
    if (quizzes.length === 0) {
      console.warn('⚠️ [SERVER] No quizzes found for productId:', productId);
      console.warn('⚠️ [SERVER] Possible reasons:');
      console.warn('   1. ProductId is incorrect:', productId);
      console.warn('   2. No quizzes are assigned to this product');
      console.warn('   3. API response structure:', JSON.stringify(quizzesData, null, 2));
    } else {
      console.log('✅ [SERVER] Successfully fetched', quizzes.length, 'quizzes for productId:', productId);
    }

    // 3. Fetch reports for each quiz in parallel for better performance
    let latestReport = null;
    let latestDate = null;
    let latestQuizTitle = null;

    // Fetch all reports in parallel
    console.log('\n🌐 [SERVER] ============================================');
    console.log('🌐 [SERVER] STEP 3: Fetching Reports for All Quizzes (Parallel)');
    console.log('🌐 [SERVER] ============================================');
    console.log('👤 [SERVER] Searching for User ID:', userId);
    console.log('📋 [SERVER] Will fetch reports for', quizzes.length, 'quizzes in parallel');
    
    const reportPromises = quizzes.map(async (quiz: any) => {
      const reportsUrl = `${baseUrl}/public/v1/quizzes/${quiz.id}/reports?mid=${mid}&key=${key}&skip=0&limit=100`;
      console.log('\n📝 [SERVER] Processing Quiz:', quiz.id);
      console.log('   - Quiz Title:', quiz.title || quiz.name || 'N/A');
      console.log('   - Reports URL:', reportsUrl);
      
      try {
        console.log('   - Making API call...');
        const reportsResponse = await fetch(reportsUrl);
        
        console.log('   - Response Status:', reportsResponse.status, reportsResponse.statusText);
        console.log('   - Response OK:', reportsResponse.ok);
        
        if (!reportsResponse.ok) {
          const errorText = await reportsResponse.text();
          console.warn('⚠️ [SERVER] Failed to fetch reports for quiz:', quiz.id);
          console.warn('   - Status:', reportsResponse.status);
          console.warn('   - Error:', errorText);
          return null;
        }

        const reportsData = await reportsResponse.json();
        console.log('   - Raw Response Data:', JSON.stringify(reportsData, null, 2));
        console.log('   - Response Type:', Array.isArray(reportsData) ? 'Array (Direct)' : typeof reportsData);
        console.log('   - Has "data" property:', reportsData?.data ? 'Yes' : 'No');
        
        // Handle both response formats: direct array or { data: [...] }
        let reports: any[] = [];
        if (Array.isArray(reportsData)) {
          reports = reportsData;
          console.log('   - Response is direct array, using as-is');
        } else if (reportsData?.data && Array.isArray(reportsData.data)) {
          reports = reportsData.data;
          console.log('   - Response has "data" property with array, extracting array');
        } else if (reportsData?.data) {
          // If data exists but is not array, try to convert
          reports = Array.isArray(reportsData.data) ? reportsData.data : [];
          console.log('   - Response has "data" property but not array, attempting conversion');
        } else {
          console.log('   - Unknown response format, defaulting to empty array');
        }
        
        console.log('   - Total Reports Found:', reports.length);
        console.log('   - Reports Array Type:', Array.isArray(reports) ? 'Valid Array' : 'Not Array');
        console.log('   - Searching for User ID:', userId);
        console.log('   - User ID Type:', typeof userId);
        
        // Log all userIds in reports for debugging
        if (reports.length > 0) {
          console.log('   - All User IDs in Reports:');
          reports.forEach((r: any, index: number) => {
            console.log(`      [${index}] User ID: ${r.userId} (Type: ${typeof r.userId}) | Match: ${r.userId === userId ? '✅ YES' : '❌ NO'}`);
          });
        }

        // Filter by userId - strict string comparison
        const userReports = reports.filter((r: any) => {
          const reportUserId = String(r.userId || '').trim();
          const searchUserId = String(userId || '').trim();
          const matches = reportUserId === searchUserId;
          
          if (!matches && reports.length > 0) {
            console.log(`   - User ID Mismatch: Report UserID="${reportUserId}" !== Search UserID="${searchUserId}"`);
          }
          
          return matches;
        });
        
        console.log('   - User Reports Found:', userReports.length);
        if (userReports.length > 0) {
          console.log('   ✅ MATCHING USER REPORTS FOUND:');
          userReports.forEach((report: any, index: number) => {
            const reportDate = report.createdDate?.$date || report.createdDate;
            console.log(`      [${index + 1}] Report Details:`);
            console.log(`         - User ID: ${report.userId}`);
            console.log(`         - Created Date: ${reportDate}`);
            console.log(`         - Total Questions: ${report.totalQuestions}`);
            console.log(`         - Correct Questions: ${report.correctQuestions}`);
            console.log(`         - Marks Obtained: ${report.marksObtained}`);
            console.log(`         - Sections: ${Object.keys(report.sectionLevelReport || {}).join(', ')}`);
            console.log(`         - Full Report:`, JSON.stringify(report, null, 2));
          });
        } else {
          console.log('   ⚠️ No matching user reports found for User ID:', userId);
        }

        // Return all user reports with quiz info
        return userReports.map((report: any) => {
          // Handle date parsing - support both $date format and direct date string
          let reportDate: Date;
          if (report.createdDate?.$date) {
            reportDate = new Date(report.createdDate.$date);
          } else if (report.createdDate) {
            reportDate = new Date(report.createdDate);
          } else {
            reportDate = new Date(0); // Default to epoch if no date
          }
          
          console.log(`   - Parsed Date for Report: ${reportDate.toISOString()}`);
          
          return {
            report,
            quizId: quiz.id,
            quizTitle: quiz.title || quiz.name || 'QET Test',
            reportDate: reportDate
          };
        });
      } catch (error: any) {
        console.warn('⚠️ [SERVER] Error fetching reports for quiz:', quiz.id);
        console.warn('   - Error Message:', error.message);
        console.warn('   - Error Stack:', error.stack);
        return null;
      }
    });

    // Wait for all reports to fetch in parallel
    console.log('🌐 [SERVER] ============================================');
    console.log('🌐 [SERVER] STEP 3: Fetching Reports for All Quizzes (Parallel)');
    console.log('🌐 [SERVER] ============================================');
    console.log('⏳ [SERVER] Fetching reports for', quizzes.length, 'quizzes in parallel...');
    
    const allReportsResults = await Promise.all(reportPromises);
    
    console.log('✅ [SERVER] All reports fetched in parallel');
    console.log('📊 [SERVER] Total report results:', allReportsResults.filter(r => r !== null).length);

    // Find latest report from all quizzes
    console.log('\n🌐 [SERVER] ============================================');
    console.log('🌐 [SERVER] STEP 3.5: Finding Latest Report');
    console.log('🌐 [SERVER] ============================================');
    console.log('🔍 [SERVER] Finding latest report from all quizzes...');
    console.log('👤 [SERVER] Searching for User ID:', userId);
    
    let totalReportsChecked = 0;
    const allUserReports: any[] = [];
    
    // First, collect all user reports
    for (const result of allReportsResults) {
      if (!result || result.length === 0) continue;
      allUserReports.push(...result);
    }
    
    console.log('📊 [SERVER] Total User Reports Collected:', allUserReports.length);
    
    if (allUserReports.length === 0) {
      console.log('⚠️ [SERVER] No user reports found in any quiz');
    } else {
      console.log('📋 [SERVER] All User Reports:');
      allUserReports.forEach((item, index) => {
        console.log(`   [${index + 1}] Quiz: ${item.quizTitle}`);
        console.log(`       Date: ${item.reportDate.toISOString()}`);
        console.log(`       User ID: ${item.report.userId}`);
        console.log(`       Marks: ${item.report.marksObtained}/${item.report.totalQuestions}`);
      });
    }
    
    // Now find the latest one
    for (const item of allUserReports) {
      totalReportsChecked++;
      const reportDate = item.reportDate;
      const reportUserId = item.report.userId;
      
      console.log(`\n📅 [SERVER] Checking Report #${totalReportsChecked}:`);
      console.log('   - Quiz Title:', item.quizTitle);
      console.log('   - Quiz ID:', item.quizId);
      console.log('   - Report User ID:', reportUserId);
      console.log('   - Report Date:', reportDate.toISOString());
      console.log('   - Report Date (Readable):', reportDate.toLocaleString());
      console.log('   - Current Latest Date:', latestDate ? latestDate.toISOString() : 'None');
      console.log('   - Marks Obtained:', item.report.marksObtained);
      console.log('   - Total Questions:', item.report.totalQuestions);
      console.log('   - Sections:', Object.keys(item.report.sectionLevelReport || {}).join(', '));
      
      // Verify userId match
      if (String(reportUserId).trim() !== String(userId).trim()) {
        console.log('   ⚠️ WARNING: User ID mismatch! Skipping this report.');
        console.log(`      Expected: "${userId}"`);
        console.log(`      Found: "${reportUserId}"`);
        continue;
      }
      
      if (!latestDate || reportDate > latestDate) {
        latestDate = reportDate;
        latestReport = item.report;
        latestQuizTitle = item.quizTitle;
        console.log('   ✅ NEW LATEST REPORT FOUND!');
        console.log('   - This report is now the latest');
        console.log('   - Complete Report Data:', JSON.stringify(item.report, null, 2));
      } else {
        const timeDiff = latestDate.getTime() - reportDate.getTime();
        const daysDiff = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
        const hoursDiff = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        console.log(`   ⏭️ Skipped (older by ${daysDiff} days, ${hoursDiff} hours)`);
      }
    }
    
    console.log('\n📊 [SERVER] Report Analysis Summary:');
    console.log('   - Total Reports Checked:', totalReportsChecked);
    console.log('   - Total User Reports Found:', allUserReports.length);
    if (latestReport) {
      console.log('   ✅ Latest Report Found:');
      console.log('      - Quiz Title:', latestQuizTitle);
      console.log('      - Report Date:', latestDate?.toISOString());
      console.log('      - Report Date (Readable):', latestDate?.toLocaleString());
      console.log('      - User ID:', latestReport.userId);
      console.log('      - Marks Obtained:', latestReport.marksObtained);
      console.log('      - Total Questions:', latestReport.totalQuestions);
      console.log('      - Sections:', Object.keys(latestReport.sectionLevelReport || {}).join(', '));
      console.log('      - Complete Report:', JSON.stringify(latestReport, null, 2));
    } else {
      console.log('   ⚠️ No latest report found');
      console.log('   - This could mean:');
      console.log('     1. No reports exist for this user');
      console.log('     2. User ID mismatch in all reports');
      console.log('     3. Reports exist but date parsing failed');
      console.log('   📋 Searched in', quizzes.length, 'quizzes');
    }

    // 4. Calculate QET percentage
    console.log('\n🌐 [SERVER] ============================================');
    console.log('🌐 [SERVER] STEP 4: Calculate QET Percentage');
    console.log('🌐 [SERVER] ============================================');
    
    let qetPercentage = 0;
    if (latestReport) {
      console.log('✅ [SERVER] Latest Report Found!');
      console.log('📊 [SERVER] Latest Report Details:', JSON.stringify({
        quizTitle: latestQuizTitle,
        userId: latestReport.userId,
        totalQuestions: latestReport.totalQuestions,
        correctQuestions: latestReport.correctQuestions,
        incorrectQuestions: latestReport.incorrectQuestions,
        skippedQuestions: latestReport.skippedQuestions,
        marksObtained: latestReport.marksObtained,
        sectionLevelReport: latestReport.sectionLevelReport
      }, null, 2));
      
      const sectionReports = latestReport.sectionLevelReport || {};
      const sections = Object.values(sectionReports) as any[];
      
      console.log('📊 [SERVER] Section Reports Object:', JSON.stringify(sectionReports, null, 2));
      console.log('📊 [SERVER] Number of sections:', sections.length);
      
      if (sections.length > 0) {
        console.log('📊 [SERVER] Calculating average of section percentages...');
        let sectionCount = 0;
        const totalSectionPercentage = sections.reduce((sum: number, section: any) => {
          sectionCount++;
          const sectionPct = section.sectionPercentage || 0;
          const sectionName = Object.keys(sectionReports)[sectionCount - 1] || `Section ${sectionCount}`;
          console.log(`   - ${sectionName}: ${sectionPct}%`);
          console.log(`     Full Section Data:`, JSON.stringify(section, null, 2));
          return sum + sectionPct;
        }, 0);
        qetPercentage = Math.round(totalSectionPercentage / sections.length);
        console.log('✅ [SERVER] QET Percentage Calculation:');
        console.log('   - Total Section Percentage Sum:', totalSectionPercentage);
        console.log('   - Number of Sections:', sections.length);
        console.log('   - Average (QET Percentage):', qetPercentage + '%');
      } else {
        console.log('⚠️ [SERVER] No sections found in report');
        console.log('⚠️ [SERVER] Section Reports Object:', sectionReports);
        console.log('⚠️ [SERVER] Report Structure:', JSON.stringify(latestReport, null, 2));
      }
    } else {
      console.log('⚠️ [SERVER] No report found for user:', userId);
      console.log('📋 [SERVER] Searched in', quizzes.length, 'quizzes');
      console.log('📋 [SERVER] All quizzes checked but no matching reports found');
    }

    // 5. Return student data with QET percentage
    console.log('\n🌐 [SERVER] ============================================');
    console.log('🌐 [SERVER] STEP 4: Final Response');
    console.log('🌐 [SERVER] ============================================');
    
    const result = {
      email: learner.email,
      name: learner.name,
      phone: learner.mobile,
      userId: userId,
      qetPercentage: qetPercentage,
      latestReport: latestReport,
      quizTitle: latestQuizTitle,
      segment: learner.segment
    };

    console.log('✅ [SERVER] Final Response Data:');
    console.log(JSON.stringify(result, null, 2));
    console.log('\n📊 [SERVER] Summary:');
    console.log('   - Email:', result.email);
    console.log('   - Name:', result.name);
    console.log('   - Phone:', result.phone);
    console.log('   - User ID:', result.userId);
    console.log('   - QET Percentage:', result.qetPercentage + '%');
    console.log('   - Quiz Title:', result.quizTitle || 'N/A');
    console.log('   - Has Report:', result.latestReport ? 'Yes' : 'No');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    return NextResponse.json(result, { status: 200 });
  } catch (error: any) {
    console.error('\n❌ [SERVER] ERROR in Student QET API');
    console.error('Error Message:', error.message);
    console.error('Stack:', error.stack);
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    return NextResponse.json(
      { 
        error: 'Failed to fetch student QET data', 
        message: error.message 
      },
      { status: 500 }
    );
  }
}

