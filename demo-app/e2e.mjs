import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // Listen to network requests to intercept the POST to /api/capsules
  let capsuleData = null;
  page.on('request', request => {
    if (request.url().includes('/api/capsules') && request.method() === 'POST') {
      capsuleData = request.postData();
      console.log('Intercepted capsule POST request!');
    }
  });

  page.on('console', msg => console.log('Browser:', msg.text()));

  await page.goto('http://localhost:8080/demo-app/index.html');
  await page.waitForTimeout(500); // let init finish

  console.log('Clicking Add to Cart...');
  await page.click('#btn-add');
  await page.waitForTimeout(100);

  console.log('Clicking Checkout...');
  await page.click('#btn-checkout');
  await page.waitForTimeout(100);

  console.log('Clicking Make Fetch Request...');
  await page.click('#btn-fetch');
  await page.waitForTimeout(500); // wait for fetch

  console.log('Clicking Trigger Error...');
  await page.click('#btn-error');
  await page.waitForTimeout(500); // wait for handleError to finish and POST the capsule

  if (capsuleData) {
    console.log('\n--- CAPSULE DATA ---');
    console.log(JSON.stringify(JSON.parse(capsuleData), null, 2));
    console.log('--- END CAPSULE DATA ---\n');
  } else {
    console.log('FAIL: No capsule was sent.');
  }

  await browser.close();
  process.exit(0);
})();
