# ตั้งค่า "ห้องเพื่อน" (Firebase) สำหรับเว็บบน GitHub Pages

ทำครั้งเดียว ประมาณ 10 นาที และใช้ Firebase แบบฟรี (Spark plan) ได้

## 1. สร้างโปรเจกต์ Firebase
1. เข้า https://console.firebase.google.com แล้วกด **Add project** ตั้งชื่ออะไรก็ได้ (ปิด Google Analytics ได้)
2. ในหน้าโปรเจกต์ กดไอคอน **`</>`** (Web) เพื่อเพิ่มเว็บแอป ตั้งชื่อเล่น ไม่ต้องติ๊ก Hosting
3. Firebase จะแสดง `firebaseConfig` ให้คัดลอกเฉพาะก้อน `{ ... }`

## 2. เปิดการล็อกอินแบบไม่ระบุตัวตน
**Build → Authentication → Get started → Sign-in method → Anonymous → Enable → Save**
(ผู้เล่นไม่ต้องสมัครอะไร ระบบใช้สิ่งนี้เพื่อให้แต่ละคนแก้ได้แค่ห้องของตัวเอง)

## 3. สร้างฐานข้อมูล Firestore
**Build → Firestore Database → Create database** เลือก location `asia-southeast1` (สิงคโปร์) แล้วเลือก **production mode**

จากนั้นไปที่แท็บ **Rules** วางกฎนี้แทนของเดิม แล้วกด **Publish**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /rooms/{code} {
      allow read: if true;
      allow create: if request.auth != null
        && code.matches('^[A-Z0-9]{6}$')
        && request.resource.data.uid == request.auth.uid
        && request.resource.data.data is string
        && request.resource.data.data.size() < 600000;
      allow update: if request.auth != null
        && resource.data.uid == request.auth.uid
        && request.resource.data.uid == request.auth.uid
        && request.resource.data.data is string
        && request.resource.data.data.size() < 600000;
      allow delete: if request.auth != null && resource.data.uid == request.auth.uid;
    }
  }
}
```

## 4. ใส่ config ลงในโค้ด
เปิด `index.html` แล้วค้นหาคำว่า `FIREBASE_CONFIG` จะเจอบรรทัด

```js
const FIREBASE_CONFIG = null;
```

แก้เป็นค่าที่คัดลอกมา เช่น

```js
const FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "my-dorm.firebaseapp.com",
  projectId: "my-dorm",
  storageBucket: "my-dorm.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

ค่าพวกนี้ใส่ในเว็บสาธารณะได้ปกติ เพราะสิ่งที่กันไม่ให้คนอื่นแก้ห้องเราคือกฎในข้อ 3

จากนั้น commit และ push ขึ้น GitHub ได้เลย

## วิธีเล่น
- กดแท็บ **ห้องเพื่อน** (ไอคอนบ้านสองหลัง) → **สร้างรหัสห้องของฉัน** → กด **คัดลอก** แล้วส่งให้เพื่อน
- เพื่อนเปิดเว็บเดียวกัน ใส่รหัสในช่อง **ใส่รหัสห้องเพื่อน** → **ต่อห้อง** ห้องทั้งสองจะมาต่อกัน
- ใครใส่รหัสของห้องไหนในแถวก็ได้ จะไปต่อท้ายแถวนั้น ต่อกันได้หลายห้อง ระเบียงทุกห้องหันไปทางเดียวกันจึงไม่ชนกัน
- ปุ่ม ‹ › ด้านบนใช้เลื่อนไปดูห้องข้าง ๆ ปุ่ม ▯▯▯ ใช้ดูทั้งแถว หรือกดชื่อห้องในรายการก็ได้
- ห้องเพื่อนดูได้อย่างเดียว ถ้าเพื่อนจัดห้อง ห้องจะเปลี่ยนให้เห็นภายในประมาณ 1 วินาที
- ประตูกระจกระเบียงเลื่อนเปิดปิดได้ โดยแตะที่บานกระจก หรือไปที่แท็บ **ห้อง → ผ้าม่าน → เลื่อนเปิดประตูระเบียง** เพื่อนจะเห็นประตูเปิดปิดตามไปด้วย

## ข้อจำกัดที่ควรรู้
- **รูปที่อัปโหลดเอง** (กรอบรูป ผ้าปูลายรูปตัวเอง) ยังไม่ส่งไปให้เพื่อนเห็น เพื่อนจะเห็นเป็นลายปกติแทน
- รหัสห้องผูกกับเบราว์เซอร์ที่สร้าง ถ้าล้างข้อมูลเว็บหรือเปลี่ยนเครื่อง ต้องสร้างรหัสใหม่ (ห้องเดิมจะยังอยู่ แต่แก้ไม่ได้แล้ว)
- ใครมีรหัสก็เข้ามาดูห้องได้ และเห็นชื่อห้องที่ตั้งไว้
- แสดงห้องข้าง ๆ ได้ฝั่งละสูงสุด 6 ห้อง เพื่อไม่ให้เครื่องช้า
