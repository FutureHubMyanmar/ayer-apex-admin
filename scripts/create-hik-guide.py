from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Preformatted
from pathlib import Path

output = Path('output/pdf/hikvision-qr-integration-guide.pdf')
output.parent.mkdir(parents=True, exist_ok=True)
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='CodeBox', fontName='Courier', fontSize=8, leading=11, backColor=colors.HexColor('#eef3f8'), leftIndent=8, rightIndent=8, spaceBefore=7, spaceAfter=9))
doc = SimpleDocTemplate(str(output), pagesize=A4, rightMargin=46, leftMargin=46, topMargin=42, bottomMargin=42)
story = []
def heading(t): story.append(Paragraph(t, styles['Heading2']))
def text(t): story.append(Paragraph(t, styles['BodyText'])); story.append(Spacer(1, 7))
def code(t): story.append(Preformatted(t, styles['CodeBox']))
story.append(Paragraph('Hikvision QR integration: test guide', styles['Title']))
text('Sky Haven | Device-generated QR | Experimental operator workflow')
heading('1. Flow')
text('Sky Haven test command sends an ISAPI request to the configured terminal. A compatible device returns QRCodeString. The command converts that string to an SVG QR image, which can be scanned by the reader. An event stream may report the outcome.')
heading('2. Prerequisites')
text('Connect the terminal to the same network. Configure HIKVISION_HOST, HIKVISION_PORT, HIKVISION_PROTOCOL, HIKVISION_USERNAME and HIKVISION_PASSWORD in the local .env. Use the terminal IP, not the HikCentral server or 127.0.0.1. HTTPS requires a trusted device certificate. Do not share credentials.')
text('Confirm that the model and firmware support QRCodeInfo, and that the reader, device QR encryption configuration, test person and door permissions are configured. Do not change an existing encryption key just to test: it may affect existing credentials.')
heading('3. Check the connection and capabilities')
code('npm.cmd run hik:test')
text('Look for device model, firmware, isSupportQRCodeInfo and isSupportQRCodeEncryption. Scan a test code while the event stream is open. Device behavior and event contents depend on firmware.')
heading('4. Generate a test QR')
text('Use a person ID already authorized on the device and values confirmed by its documentation. The meaning and units of valid, and use-count behavior, are firmware dependent.')
code('npm.cmd run hik:qr -- 123 60 1')
text('This example sends employeeNo 123, valid 60 and times 1. Replace all sample values. A successful response writes .local/hik-test-qr.svg. Open it and scan it on the reader. Treat the SVG as a credential and remove it after the test.')
heading('5. Request and response')
code('POST /ISAPI/AccessControl/QRCodeInfo?format=json\nContent-Type: application/json\n\n{"QRCodeInfoCond":{"employeeNo":"123",\n "valid":60,"times":1}}\n\nResponse: {"QRCodeInfo":{"QRCodeString":"..."}}')
text('This schema is based on a community device test, not a guarantee for your model. Some firmware may require security and iv parameters or other fields that this test command does not implement. HTTP success alone does not prove access permission or a successful scan.')
heading('6. Current limits')
text('This is an operator-only command-line test, not a finished dashboard or production access workflow. It does not verify the person, permissions, expiry, revocation, reader configuration or physical access. It does not configure encryption keys. Hardware and Digest authentication remain unverified until tested on the target device.')
heading('References')
text('Hikvision ISAPI workflow: https://www.scribd.com/document/803158462/Face-Recognition-Dev-Guide-Clean')
text('Community device example: https://github.com/Danielnvcd/Hikvision-ISAPI-docs/blob/main/11-qr.md (independent source).')
doc.build(story)
print(output)
