"""Bank-like messages and what server.py makes of them, for the Android app's own reader.
   python tests/sms_cases.py   → android/app/src/test/sms.json"""
import itertools, json, os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, root)
import server
B = ["Dear Customer, Your A/C ##1234567 is debited by NPR 1,250.00 on 2026-12-20. Remarks: Bhatbhateni kirana. Avl Bal NPR 45,300.55",
     "NPR 45,000.00 credited to your account 0012345678 on 01/12/2026 for salary Mangsir. Available balance is NPR 90,300.55", "Rs. 200 paid to Ncell recharge 9801234567. Ref 88123344",
     "Your OTP is 482913 for payment of Rs 500", "Use code: 482913 to transfer NPR 9,000", "तपाईंको खातामा रु. 5000 जम्मा भयो", "तपाईंको खाताबाट रु ३०० खर्च भयो", "रु 1,500.5 भुक्तानी NEA बिजुली बिल",
     "Withdrawn NPR 5000 at ATM Kalanki on 2026-12-11. Balance: 1200 NPR", "Payment of Rs.350 for Pathao ride successful", "Refund of NPR 99 received from Daraz", "1500 NPR sent to Ram Bahadur (9800000009) from eSewa",
     "Interest NPR 12.35 credited. TDS NPR 0.62 debited", "Recharge now! Get 20% bonus on Rs 100 pack", "Balance is NPR 100", "Hello, bholi bhetaula", "Fund transferred to A/C 111122223333 NPR 7,777 Particulars - ghar bhada; thanks",
     "Cash back Rs 0 received", "Purchase NPR 2,499.99 at KFC restaurant dated 2026-12-01", "Dr NPR 60 bus ticket", "Cr. NPR 1200.10 by cheque", "NPR 3,000 deposited by SELF", "Your fee NPR 1200 paid to school", "Loan EMI Rs 9,500 deducted"]
S = ["NIC_ASIA", "eSewa", "Khalti", "9800000001"]
msgs = [{"number": S[(i + j) % 3], "received": f"2026-12-{10 + i % 15:02d} 0{j}:15:0{i % 10}", "body": b if not j else b + "\n  Thank you"} for (i, b), j in itertools.product(enumerate(B), range(2))]
msgs += [{"number": "9800000001", "received": "2026-12-20 10:00:00", "body": "Bhai khana khayau? 😀"}]
json.dump({"messages": msgs, "answers": [server.sms_parse(m) for m in msgs]}, open(os.path.join(root, "android/app/src/test/sms.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(msgs))
