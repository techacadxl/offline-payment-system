# **App Name**: AcadXL Receipt Builder

## Core Features:

- Receipt Form: Form to input student details, payment information, and course specifics.
- Auto-Generate Receipt Number: Automatically generate a unique receipt number in the format ACX-2025-001.
- Populate Current Date: Automatically fill the current date on the receipt.
- Live Receipt Preview: Show a live, updating preview of the receipt as the user fills out the form.
- PDF Generation: Generate a downloadable PDF of the receipt, precisely matching the original design, including logo, company details, and 'Kindly Keep This Receipt Safe' text.
- Downloadable Filename: Name the downloaded PDF in the format: AcadXL_Receipt_<StudentName>_<Date>.pdf.
- Firebase storage: Store the PDF URL in Firebase along with student details

## Style Guidelines:

- Background: Light grey (#f0f0f0) to provide a subtle contrast.
- Primary color: Blue (#3490dc) for the header and key elements to convey professionalism and trust.
- Accent color: Lighter blue (#6cb2eb) for button hover effects to provide interactive feedback.
- Body and headline font: 'Inter', sans-serif, for a modern, machined, neutral look that works well for both headlines and body text.
- Note: currently only Google Fonts are supported.
- Use a clean, white card layout with a subtle shadow effect to highlight the form and receipt preview.
- Employ simple, professional icons for form fields and actions (e.g., download, print).
- Incorporate smooth transition animations on button hover and form interactions.