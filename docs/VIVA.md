# ZYPKRON viva guide

Yeh guide simple Roman Urdu mein hai. Pehle demo ki practice karein (animation takreeban 6 second ki hai, jaldi ho to **Skip** dabayein), phir sawalon ke jawab apne alfaaz mein yaad karein.

## 2 minute ka demo

| Waqt | Kya karein | Kya bolein |
|---|---|---|
| 0:00 | Home page kholein, thora scroll karein | "Assalam o alaikum. Yeh ZYPKRON hai. Yeh browser ke andar text ko encrypt karta hai. Humne GraphLock naam ka cipher design kiya hai, jis mein password khud tay karta hai ke cipher ke hisse kis order mein chalenge." |
| 0:20 | **Encrypt** page par `سلام 👋 Hello` likhein, password `demo-password-1` dein, **Encrypt** dabayein | "Robot jo raasta dikha raha hai woh is message ka asli raasta hai. Chaar rounds hain, aur har round mein chhe nodes." |
| 0:50 | **Try decrypting it**, phir **Decrypt** | "Decrypt mein wohi raasta ulta chalta hai. Urdu aur emoji bhi theek wapas aate hain." |
| 1:05 | Password badal kar **Decrypt** | "Ghalat password par pehle seal check hoti hai. Match na ho to kuch bhi decrypt nahi hota." |
| 1:20 | **Graph** page, **Compare passwords** (yahan sirf demo password likhein) | "`karachi123` aur `karachi124` mein sirf aik character ka farq hai, lekin raaste badal gaye." |
| 1:40 | **Cipher lab** page, Caesar, phir Hill | "Yahan 12 classical ciphers alag alag chalte hain, apni kamzoriyon ke sath." |
| 1:50 | **How it works**, live tests | "GraphLock naya hai aur kisi expert ne is ka review nahi kiya, is liye upar AES-256-GCM bhi lagaya hai." |

## Encryption ke steps

1. **Password se keys.** Password ke sath 16 random bytes (salt) milte hain. PBKDF2 is ko 600,000 dafa repeat karta hai, taake andaza lagana slow ho. Is se teen keys banti hain: GraphLock ki, seal ki, aur AES ki.
2. **Message se bytes.** Text UTF-8 bytes ban jata hai. Bytes ko 16 ke multiple tak bharte hain. Isay padding kehte hain.
3. **Round ki shuruaat: VIC chain.** Har byte apne parosi mein jama hota hai, pehle aage phir peeche. Is se aik chhoti tabdeeli poore message mein phail jati hai.
4. **Chhe nodes.** Key 336 raaston mein se aik chunti hai. Raasta har node par aik dafa jata hai. Yeh sab 4 rounds mein hota hai, aur har round ka raasta alag chuna jata hai.
5. **Vernam keystream.** Result ko key se bani hui stream ke sath XOR karte hain.
6. **AES-256-GCM.** Agar switch on hai to poora result dobara AES se encrypt hota hai.
7. **HMAC seal.** Aakhir mein HMAC-SHA256 lagta hai, taake koi tabdeeli chhup na sake.

**Decryption:** pehle seal check, phir AES ulta, keystream ulta, phir round 4 se round 1 tak har raasta ulta.

## Kis cipher ne kya diya

| Cipher | Kya liya | Kahan |
|---|---|---|
| Vigenere (Caesar shift ke sath) | Har position par alag shift | Node V |
| Monoalphabetic with keyword | Key se bani 256 values ki table | Node K |
| Playfair | Pair aur rectangle ka rule, 16x16 grid | Node P |
| Hill | 2x2 matrix, mod 256 | Node H |
| Rail Fence | Zigzag tarteeb | Node R |
| Route | Spiral tarteeb | Node O |
| VIC | Chain addition | Har round ka shuru |
| Homophonic | Aik message ke kai output | Random salt |
| Vernam | XOR | Aakhri round ke baad |

ROT-13 aur baghair keyword wala monoalphabetic sirf Lab mein hain.

## Sawal aur jawab

**ZYPKRON ka matlab kya hai?**
Z, P aur K team ke naam hain: Zaheer Ali, Pawan aur Karan. Robot ZPK-12 hai, kyun ke 12 classical ciphers hain.

**Fixed order kyun nahi rakha?**
Fixed order sab ke liye aik jaisa hota hai. GraphLock mein order bhi key par depend karta hai. Lekin asal hifazat 256-bit key se aati hai, raaste se nahi.

**336 raaste kaise aaye?**
Chhe nodes ke 720 orders bante hain. Humne do joriyan mana ki hain: R aur O, kyun ke dono sirf jagah badalte hain, aur K aur P, kyun ke dono sirf value badalte hain. Aik jori sath ho to 240 orders bante hain, dono sath hon to 96. Is liye 720 - 240 - 240 + 96 = 336.

**Decryption ko raasta kaise pata chalta hai?**
Raasta message mein likha nahi hota. Salt message ke sath hota hai. Wohi password aur wohi salt dobara wohi key banate hain, aur wohi key wohi raasta deti hai.

**Salt kyun chahiye?**
Is se aik hi message aur password ka output har dafa alag hota hai. Attacker pehle se bani hui list bhi use nahi kar sakta. Salt secret nahi hota.

**HMAC kyun lagaya?**
Encryption akeli yeh nahi batati ke message badla gaya hai. HMAC aik character ki tabdeeli bhi pakar leta hai. Isay hum decrypt karne se pehle check karte hain.

**Ghalat password aur badle hue message mein farq kyun nahi batate?**
Dono mein HMAC fail hota hai, aur app ko sach mein nahi pata ke wajah kaunsi thi. Is liye hum dono ka naam lete hain.

**Kya yeh sab se secure cipher hai?**
Nahi. GraphLock naya hai aur cryptographers ne is ka review nahi kiya. Real use ke liye AES jaisa review kiya hua cipher behtar hai.

**Phir AES kyun add kiya?**
Taake GraphLock mein koi kamzori nikle to bhi message AES se mehfooz rahe. AES ki key alag hai.

**Kamzoriyan kya hain?**
- GraphLock ka professional review nahi hua.
- Kamzor password ka andaza lagaya ja sakta hai. PBKDF2 sirf raftaar kam karta hai.
- Vernam step mein generated keystream hai, is liye yeh asli one-time pad nahi.
- Password bhool jayen to message wapas nahi aa sakta.
- Agar computer mein virus ho to browser app bhi message nahi bacha sakti.

**ROT-13 GraphLock mein kyun nahi hai?**
Us mein key hi nahi hoti. Har koi usay seedha khol sakta hai, is liye hifazat mein kuch izafa nahi hota.

**Baghair keyword wala monoalphabetic kyun nahi?**
Node K pehle hi yahi kaam karta hai. Dobara lagane ka faida nahi.

**Kya yeh cipher naya hai ya pehle se mojood hai?**
Classical ciphers purane hain, aur unhein milana bhi naya idea nahi. Published papers mein Caesar, Rail Fence aur Vigenere mila kar use hue hain, aur mod 256 Hill ke sath Rail Fence bhi. Graph theory bhi encryption research mein use hui hai. Hamara apna design yeh khaas combination hai: chhe cipher parts graph ke nodes, do mana joriyan, har round mein password se chuna hua naya raasta, aur VIC chaining. Aik chhoti web search mein bilkul aisa cipher nahi mila.
Papers: <https://doi.org/10.1051/matecconf/202439201112> aur <https://www.jurnal.polgan.ac.id/index.php/jmp/article/download/16545/4264/32752>

**Avalanche test kya hai?**
Message ka aik bit badal kar dekhte hain ke output ke kitne bits badle. Taqreeban 50% achhi mixing ki nishani hai. Yeh security ka saboot nahi hai.

**Message server par jata hai?**
Nahi. Koi backend nahi hai. Sara kaam browser ke Web Worker mein hota hai, aur message ya password kahin save nahi hota.

**Kaise pata ke code sahi hai?**
Aik alag Python version hai (`reference/graphlock_ref.py`). Dono versions ke output test vectors par byte by byte match karte hain. Har header, salt, body aur HMAC byte badal kar bhi test kiya hai ke message reject hota hai.

**Animation asli hai ya sirf video?**
Video nahi hai. Robot aik tasveer hai jise website khud roshni aur harkat deti hai, aur us ke seene ke andar ka core real-time 3D hai. Animation encryption ka asli trace parhti hai, aur aik automatic test check karta hai ke order trace wala hi hai.

**Kya AI use hua?**
Haan. AI tools ne design, robot ki tasveer aur code mein madad ki. Kya banana hai aur kaisa dikhna hai, yeh faisle hamare the. Code sahi hai ya nahi, yeh automatic tests check karte hain.

## "Break it" page (`/break`) ke sawal

**Demo kaise karun?**
Page khol kar **Break all** dabayein. Page 12 ciphers ko ek ek karke torta hai, phir wohi attacks GraphLock par chalata hai. Aakhri table mein sab ke nateeje aur waqt hain. Password wala hissa sab se lamba hai, us ke liye takreeban ek minute rakhein.

**Kya yeh attacks asli hain?**
Haan. Page ek random key se message encrypt karta hai. Attack ko sirf ciphertext milta hai, aur jahan likha ho wahan message ka maloom hissa. Key attack ko nahi di jati. "What the attacker had" khol kar yeh dekha ja sakta hai. Waqt bhi asli napa hua hai.

**Computer ko kaise pata chalta hai ke jawab English hai?**
Us ke paas aam chaar harfi groups ki ginti hai, jaise TION aur THER. Jis text mein aise groups zyada hon, us ka score zyada hota hai. Yeh ginti purani public-domain kitabon se bani hai.

**Monoalphabetic ki 26! keys hain, phir bhi kaise toota?**
Saari keys try nahi karte. Har harf hamesha ek hi harf banta hai, is liye harfon ki ginti chhupti nahi. Attack ginti se pehla andaza lagata hai, phir do do harf badal kar score behtar karta jata hai. Isay hill climbing kehte hain.

**Vigenere kaise toota?**
Pehle keyword ki lambai nikalte hain. Sahi lambai par columns mein harfon ki ginti English jaisi ho jati hai, isay index of coincidence kehte hain. Phir har column sirf ek Caesar cipher hai.

**Hill kaise toota, aur kab nahi toot-ta?**
Hill sirf zarb aur jama hai. Message ka thora hissa maloom ho to matrix ki equations hal ho jati hain. Agar maloom blocks ki matrix ka mod 26 inverse na ho, to attack ruk jata hai aur page yeh saaf batata hai. "Bad known text" se yeh dikha sakte hain.

**Playfair poora toota?**
Nahi. Hamare attack ne sirf woh pairs parhe jo maloom hisse mein aa chuke the. 5x5 square nahi mila, is liye page "Partly read" likhta hai.

**Vernam toot gaya?**
Sirf tab jab ek key do dafa use hui. Do ciphertexts ka XOR karne se key khatam ho jati hai. Random key ek hi dafa use ho to us lambai ka har message mumkin hai, aur attacker ke paas pakarne ko kuch nahi hota.

**VIC asal mein bhi itna kamzor tha?**
Nahi. Yeh sirf aasan teaching version hai jis mein key ke digits repeat hote hain. Asli VIC bohat mushkil tha.

**Chhote text par attack fail kyun hota hai?**
Ginti ke liye kaafi harf chahiye. Do teen lafzon mein kai jawab English jaise lag sakte hain. "Very short text" se yeh dikha sakte hain.

**GraphLock par yeh attacks kyun fail hue?**
- Shifts: koi ek shift hai hi nahi, password raasta chunta hai.
- Ginti: mixing aur keystream ke baad bytes ki ginti seedhi ho jati hai.
- Key length: keystream message jitna lamba hai, is liye repeat nahi hota.
- Linear solve: Hill ke sath substitution tables hain, aur chaar rounds hain.
- Wohi password dobara: har message ka naya random salt hai, is liye keys alag hoti hain.
- Badla hua text: HMAC seal ek bit ki tabdeeli bhi pakar leti hai.

**AES band kyun rakha?**
Taake test sirf GraphLock ka ho. AES on hota to pata na chalta ke attack kis ne roka.

**To kya GraphLock ko koi nahi tor sakta?**
Hum yeh daawa nahi karte. Hum sirf yeh keh sakte hain ke yeh attacks fail hue. Kisi expert ne GraphLock ka review nahi kiya, aur behtar attacks mumkin hain. Is liye asli use mein AES on rakhein.

**Password guess karne se GraphLock khul gaya, kyun?**
Demo password `karachi123` aam passwords ki list mein hai. Password mil jaye to koi cipher nahi bacha sakta. PBKDF2 har guess ko slow karta hai, lekin kamzor password phir bhi mil jata hai. Hal lamba password hai jo kisi aur ka na ho.
