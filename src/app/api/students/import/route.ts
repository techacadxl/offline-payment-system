import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import ExcelJS from 'exceljs';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    // Read file as buffer
    const arrayBuffer = await file.arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);
    
    // Get first sheet
    const worksheet = workbook.worksheets[0];
    
    // Convert to JSON - get headers from first row
    const headers: string[] = [];
    const firstRow = worksheet.getRow(1);
    firstRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      headers[colNumber - 1] = cell.value?.toString() || '';
    });
    
    // Convert rows to JSON
    const data: any[] = [];
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // Skip header row
      
      const rowData: any = {};
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const header = headers[colNumber - 1];
        if (header) {
          rowData[header] = cell.value?.toString() || '';
        }
      });
      data.push(rowData);
    });

    // Process and save to Firebase
    const students = [];
    const errors = [];

    for (let i = 0; i < data.length; i++) {
      const row: any = data[i];
      
      try {
        // Map Excel columns to student data
        // Adjust column names based on your Excel structure
        const studentData = {
          // Basic Information
          name: row['Name'] || row['name'] || row['NAME'] || '',
          phone: String(row['Phone Number'] || row['phone'] || row['Phone'] || row['PHONE NUMBER'] || '').replace(/\D/g, ''),
          email: row['Passport Size Picture'] || row['Email'] || row['email'] || row['EMAIL'] || row['Passport Size Picture'] || '',
          
          // Course Information
          course: row['Course'] || row['course'] || row['COURSE'] || '',
          
          // Family Information
          fatherName: row['Father Name'] || row['Father Name'] || row['fatherName'] || row['FATHER NAME'] || '',
          fatherMobile: String(row['Father Mobile Ni'] || row['Father Mobile'] || row['fatherMobile'] || row['FATHER MOBILE NI'] || '').replace(/\D/g, ''),
          
          // Address
          address: row['Address'] || row['address'] || row['ADDRESS'] || '',
          
          // Documents (Google Drive Links)
          idProofFront: row['Id Proof Front'] || row['idProofFront'] || row['ID PROOF FRONT'] || '',
          idProofBack: row['Id Proof Back'] || row['idProofBack'] || row['ID PROOF BACK'] || '',
          passportPhoto: row['Passport Size Picture'] || row['passportPhoto'] || row['PASSPORT SIZE PICTURE'] || '',
          
          // Timestamp from Excel
          excelTimestamp: row['Timestamp'] || row['timestamp'] || row['TIMESTAMP'] || '',
          
          // Metadata
          importedAt: serverTimestamp(),
          importedFrom: 'excel',
          status: 'active'
        };

        // Validate required fields
        if (!studentData.name || !studentData.phone) {
          errors.push({
            row: i + 2, // +2 because Excel rows start at 2 (1 is header)
            error: 'Missing name or phone number',
            data: row
          });
          continue;
        }

        // Save to Firebase
        const docRef = await addDoc(collection(db, 'students'), studentData);
        
        students.push({
          id: docRef.id,
          ...studentData
        });
      } catch (error: any) {
        errors.push({
          row: i + 2,
          error: error.message || 'Unknown error',
          data: row
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Successfully imported ${students.length} students`,
      imported: students.length,
      total: data.length,
      errors: errors.length,
      errorDetails: errors.slice(0, 10) // Return first 10 errors
    });

  } catch (error: any) {
    return NextResponse.json(
      { 
        error: 'Failed to import Excel file',
        details: error.message 
      },
      { status: 500 }
    );
  }
}

