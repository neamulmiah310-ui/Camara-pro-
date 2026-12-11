# ProCam 1080 — Android APK ডাউনলোড গাইড

এই প্রজেক্টে সরাসরি **Capacitor + GitHub Actions** কনফিগারেশন যুক্ত করা হয়েছে। এখন নিচের ৩টি ধাপ অনুসরণ করলেই আসল Android `.apk` ফাইল তৈরি ও ডাউনলোড করতে পারবেন:

1. **GitHub-এ Export / Push করুন:**
   Google AI Studio-এর **Export → Export to GitHub** (অথবা ZIP ডাউনলোড করে GitHub রিপোজিটরিতে আপলোড) করুন।
2. **Actions ট্যাবে যান:**
   আপনার GitHub রিপোজিটরির উপরের **Actions** ট্যাবে গেলে **Build Android APK** নামের একটি স্বয়ংক্রিয় বিল্ড চলতে দেখবেন (প্রায় ২–৩ মিনিট সময় লাগে)।
3. **APK ডাউনলোড করুন:**
   বিল্ড সফল হলে ওই রানটির ভেতরে **Artifacts** সেকশন থেকে **`ProCam-1080-APK`** ডাউনলোড করে আপনার Android ফোনে ইনস্টল করুন।
