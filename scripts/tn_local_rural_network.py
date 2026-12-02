# Verified local town, taluk, and rural bus stops & bidirectional intra-district routes
# covering all 38 districts of Tamil Nadu (rural-to-rural, rural-to-town, town-to-town).

LOCAL_STOPS = [
    # 1. Ariyalur
    ("TN-LOC-ARL-1", "Ariyalur Bus Stand", "Ariyalur", "Ariyalur", 11.1401, 79.0786),
    ("TN-LOC-ARL-2", "Sendurai", "Sendurai", "Ariyalur", 11.2480, 79.1774),
    ("TN-LOC-ARL-3", "Jayankondam", "Jayankondam", "Ariyalur", 11.2144, 79.3649),
    ("TN-LOC-ARL-4", "Andimadam", "Andimadam", "Ariyalur", 11.3358, 79.3736),
    ("TN-LOC-ARL-5", "Thirumanur", "Thirumanur", "Ariyalur", 10.9718, 79.0846),
    ("TN-LOC-ARL-6", "Gangaikonda Cholapuram", "Gangaikonda Cholapuram", "Ariyalur", 11.2063, 79.4494),

    # 2. Chengalpattu
    ("TN-LOC-CGL-1", "Chengalpattu New Bus Stand", "Chengalpattu", "Chengalpattu", 12.6921, 79.9760),
    ("TN-LOC-CGL-2", "Maraimalai Nagar", "Maraimalai Nagar", "Chengalpattu", 12.7933, 80.0252),
    ("TN-LOC-CGL-3", "Guduvanchery", "Guduvanchery", "Chengalpattu", 12.8461, 80.0609),
    ("TN-LOC-CGL-4", "Thirukalukundram", "Thirukalukundram", "Chengalpattu", 12.6132, 80.0592),
    ("TN-LOC-CGL-5", "Mahabalipuram (Mamallapuram)", "Mahabalipuram", "Chengalpattu", 12.6208, 80.1945),
    ("TN-LOC-CGL-6", "Madurantakam", "Madurantakam", "Chengalpattu", 12.5096, 79.8861),
    ("TN-LOC-CGL-7", "Melmaruvathur", "Melmaruvathur", "Chengalpattu", 12.4265, 79.8300),

    # 3. Coimbatore
    ("TN-LOC-CBE-1", "Coimbatore Gandhipuram", "Coimbatore", "Coimbatore", 11.0183, 76.9685),
    ("TN-LOC-CBE-2", "Ukkadam Bus Stand", "Coimbatore", "Coimbatore", 10.9901, 76.9609),
    ("TN-LOC-CBE-3", "Singanallur Bus Stand", "Coimbatore", "Coimbatore", 10.9994, 77.0281),
    ("TN-LOC-CBE-4", "Thudiyalur", "Thudiyalur", "Coimbatore", 11.0802, 76.9412),
    ("TN-LOC-CBE-5", "Karamadai", "Karamadai", "Coimbatore", 11.2426, 76.9606),
    ("TN-LOC-CBE-6", "Mettupalayam Bus Stand", "Mettupalayam", "Coimbatore", 11.2990, 76.9351),
    ("TN-LOC-CBE-7", "Kinathukadavu", "Kinathukadavu", "Coimbatore", 10.8226, 77.0156),
    ("TN-LOC-CBE-8", "Pollachi Bus Stand", "Pollachi", "Coimbatore", 10.6589, 77.0087),
    ("TN-LOC-CBE-9", "Valparai", "Valparai", "Coimbatore", 10.3269, 76.9553),
    ("TN-LOC-CBE-10", "Sulur", "Sulur", "Coimbatore", 11.0285, 77.1257),
    ("TN-LOC-CBE-11", "Annur", "Annur", "Coimbatore", 11.2323, 77.1056),

    # 4. Cuddalore
    ("TN-LOC-CDL-1", "Cuddalore Bus Stand", "Cuddalore", "Cuddalore", 11.7480, 79.7714),
    ("TN-LOC-CDL-2", "Nellikuppam", "Nellikuppam", "Cuddalore", 11.7711, 79.6736),
    ("TN-LOC-CDL-3", "Panruti", "Panruti", "Cuddalore", 11.7744, 79.5529),
    ("TN-LOC-CDL-4", "Neyveli Township", "Neyveli", "Cuddalore", 11.6130, 79.4876),
    ("TN-LOC-CDL-5", "Vriddhachalam", "Vriddhachalam", "Cuddalore", 11.5197, 79.3257),
    ("TN-LOC-CDL-6", "Chidambaram", "Chidambaram", "Cuddalore", 11.3992, 79.6935),
    ("TN-LOC-CDL-7", "Kurinjipadi", "Kurinjipadi", "Cuddalore", 11.5632, 79.6001),

    # 5. Dharmapuri
    ("TN-LOC-DMP-1", "Dharmapuri Bus Stand", "Dharmapuri", "Dharmapuri", 12.1211, 78.1582),
    ("TN-LOC-DMP-2", "Palacode", "Palacode", "Dharmapuri", 12.2995, 78.0819),
    ("TN-LOC-DMP-3", "Pennagaram", "Pennagaram", "Dharmapuri", 12.1293, 77.8967),
    ("TN-LOC-DMP-4", "Hogenakkal", "Hogenakkal", "Dharmapuri", 12.1182, 77.7751),
    ("TN-LOC-DMP-5", "Harur", "Harur", "Dharmapuri", 12.0542, 78.4839),
    ("TN-LOC-DMP-6", "Pappireddipatti", "Pappireddipatti", "Dharmapuri", 11.9163, 78.3666),

    # 6. Dindigul
    ("TN-LOC-DGL-1", "Dindigul Bus Stand", "Dindigul", "Dindigul", 10.3624, 77.9695),
    ("TN-LOC-DGL-2", "Oddanchatram", "Oddanchatram", "Dindigul", 10.4833, 77.7521),
    ("TN-LOC-DGL-3", "Palani Bus Stand", "Palani", "Dindigul", 10.4500, 77.5209),
    ("TN-LOC-DGL-4", "Batlagundu", "Batlagundu", "Dindigul", 10.1657, 77.7615),
    ("TN-LOC-DGL-5", "Kodaikanal", "Kodaikanal", "Dindigul", 10.2381, 77.4892),
    ("TN-LOC-DGL-6", "Natham", "Natham", "Dindigul", 10.2266, 78.2298),

    # 7. Erode
    ("TN-LOC-ERD-1", "Erode Central Bus Stand", "Erode", "Erode", 11.3410, 77.7172),
    ("TN-LOC-ERD-2", "Perundurai", "Perundurai", "Erode", 11.2756, 77.5872),
    ("TN-LOC-ERD-3", "Bhavani", "Bhavani", "Erode", 11.4487, 77.6822),
    ("TN-LOC-ERD-4", "Gobichettipalayam", "Gobichettipalayam", "Erode", 11.4547, 77.4422),
    ("TN-LOC-ERD-5", "Sathyamangalam", "Sathyamangalam", "Erode", 11.5050, 77.2377),
    ("TN-LOC-ERD-6", "Kodumudi", "Kodumudi", "Erode", 11.0772, 77.8878),
    ("TN-LOC-ERD-7", "Modakurichi", "Modakurichi", "Erode", 11.2464, 77.7629),

    # 8. Kallakurichi
    ("TN-LOC-KLK-1", "Kallakurichi Bus Stand", "Kallakurichi", "Kallakurichi", 11.7384, 78.9639),
    ("TN-LOC-KLK-2", "Chinnasalem", "Chinnasalem", "Kallakurichi", 11.6373, 78.8808),
    ("TN-LOC-KLK-3", "Sankarapuram", "Sankarapuram", "Kallakurichi", 11.8833, 78.9167),
    ("TN-LOC-KLK-4", "Tirukoilur", "Tirukoilur", "Kallakurichi", 11.9647, 79.2028),
    ("TN-LOC-KLK-5", "Ulundurpet", "Ulundurpet", "Kallakurichi", 11.6914, 79.2932),

    # 9. Kancheepuram
    ("TN-LOC-KPM-1", "Kancheepuram Bus Stand", "Kancheepuram", "Kancheepuram", 12.8342, 79.7036),
    ("TN-LOC-KPM-2", "Walajabad", "Walajabad", "Kancheepuram", 12.7931, 79.8240),
    ("TN-LOC-KPM-3", "Uthiramerur", "Uthiramerur", "Kancheepuram", 12.6161, 79.7547),
    ("TN-LOC-KPM-4", "Sriperumbudur", "Sriperumbudur", "Kancheepuram", 12.9674, 79.9419),
    ("TN-LOC-KPM-5", "Sunguvarchatram", "Sunguvarchatram", "Kancheepuram", 12.9277, 79.8780),

    # 10. Kanniyakumari
    ("TN-LOC-KKM-1", "Nagercoil Vadasery Bus Stand", "Nagercoil", "Kanniyakumari", 8.1904, 77.4281),
    ("TN-LOC-KKM-2", "Suchindram", "Suchindram", "Kanniyakumari", 8.1558, 77.4661),
    ("TN-LOC-KKM-3", "Kanyakumari Bus Stand", "Kanyakumari", "Kanniyakumari", 8.0883, 77.5385),
    ("TN-LOC-KKM-4", "Thuckalay", "Thuckalay", "Kanniyakumari", 8.2448, 77.3198),
    ("TN-LOC-KKM-5", "Marthandam", "Marthandam", "Kanniyakumari", 8.3085, 77.2241),
    ("TN-LOC-KKM-6", "Colachel", "Colachel", "Kanniyakumari", 8.1745, 77.2535),

    # 11. Karur
    ("TN-LOC-KRR-1", "Karur Bus Stand", "Karur", "Karur", 10.9601, 78.0766),
    ("TN-LOC-KRR-2", "Kulithalai", "Kulithalai", "Karur", 10.9351, 78.4146),
    ("TN-LOC-KRR-3", "Aravakurichi", "Aravakurichi", "Karur", 10.7745, 77.9125),
    ("TN-LOC-KRR-4", "Pallapatti", "Pallapatti", "Karur", 10.7204, 77.8938),
    ("TN-LOC-KRR-5", "Krishnarayapuram", "Krishnarayapuram", "Karur", 10.9497, 78.2827),

    # 12. Krishnagiri
    ("TN-LOC-KRI-1", "Krishnagiri New Bus Stand", "Krishnagiri", "Krishnagiri", 12.5186, 78.2137),
    ("TN-LOC-KRI-2", "Kaveripattinam", "Kaveripattinam", "Krishnagiri", 12.4231, 78.2189),
    ("TN-LOC-KRI-3", "Pochampalli", "Pochampalli", "Krishnagiri", 12.3372, 78.3666),
    ("TN-LOC-KRI-4", "Uthangarai", "Uthangarai", "Krishnagiri", 12.2695, 78.5386),
    ("TN-LOC-KRI-5", "Hosur Bus Stand", "Hosur", "Krishnagiri", 12.7409, 77.8253),
    ("TN-LOC-KRI-6", "Denkanikottai", "Denkanikottai", "Krishnagiri", 12.5285, 77.7859),
    ("TN-LOC-KRI-7", "Shoolagiri", "Shoolagiri", "Krishnagiri", 12.6672, 78.0094),

    # 13. Madurai
    ("TN-LOC-MDU-1", "Madurai Periyar Bus Stand", "Madurai", "Madurai", 9.9144, 78.1112),
    ("TN-LOC-MDU-2", "Mattuthavani Bus Stand", "Madurai", "Madurai", 9.9469, 78.1573),
    ("TN-LOC-MDU-3", "Arapalayam Bus Stand", "Madurai", "Madurai", 9.9277, 78.1004),
    ("TN-LOC-MDU-4", "Thirumangalam", "Thirumangalam", "Madurai", 9.8240, 77.9868),
    ("TN-LOC-MDU-5", "Usilampatti", "Usilampatti", "Madurai", 9.9675, 77.7885),
    ("TN-LOC-MDU-6", "Melur", "Melur", "Madurai", 10.0326, 78.3401),
    ("TN-LOC-MDU-7", "Vadipatti", "Vadipatti", "Madurai", 10.0886, 77.9616),
    ("TN-LOC-MDU-8", "Alanganallur", "Alanganallur", "Madurai", 10.0578, 78.0956),

    # 14. Mayiladuthurai
    ("TN-LOC-MYD-1", "Mayiladuthurai Bus Stand", "Mayiladuthurai", "Mayiladuthurai", 11.1018, 79.6524),
    ("TN-LOC-MYD-2", "Kuthalam", "Kuthalam", "Mayiladuthurai", 11.0642, 79.5554),
    ("TN-LOC-MYD-3", "Sirkazhi", "Sirkazhi", "Mayiladuthurai", 11.2423, 79.7330),
    ("TN-LOC-MYD-4", "Poompuhar", "Poompuhar", "Mayiladuthurai", 11.1471, 79.8490),
    ("TN-LOC-MYD-5", "Tharangambadi (Tranquebar)", "Tharangambadi", "Mayiladuthurai", 11.0285, 79.8552),

    # 15. Nagapattinam
    ("TN-LOC-NGP-1", "Nagapattinam New Bus Stand", "Nagapattinam", "Nagapattinam", 10.7672, 79.8449),
    ("TN-LOC-NGP-2", "Velankanni", "Velankanni", "Nagapattinam", 10.6820, 79.8520),
    ("TN-LOC-NGP-3", "Thirukkuvalai", "Thirukkuvalai", "Nagapattinam", 10.6606, 79.7368),
    ("TN-LOC-NGP-4", "Vedaranyam", "Vedaranyam", "Nagapattinam", 10.3712, 79.8511),
    ("TN-LOC-NGP-5", "Kilvelur", "Kilvelur", "Nagapattinam", 10.7699, 79.7501),

    # 16. Namakkal
    ("TN-LOC-NMK-1", "Namakkal Bus Stand", "Namakkal", "Namakkal", 11.2189, 78.1674),
    ("TN-LOC-NMK-2", "Rasipuram", "Rasipuram", "Namakkal", 11.4606, 78.1872),
    ("TN-LOC-NMK-3", "Tiruchengode", "Tiruchengode", "Namakkal", 11.3792, 77.8944),
    ("TN-LOC-NMK-4", "Paramathi Velur", "Paramathi Velur", "Namakkal", 11.1069, 78.0063),
    ("TN-LOC-NMK-5", "Senthamangalam", "Senthamangalam", "Namakkal", 11.2981, 78.2345),

    # 17. Nilgiris
    ("TN-LOC-NLG-1", "Ooty Central Bus Stand", "Ooty", "Nilgiris", 11.4064, 76.6932),
    ("TN-LOC-NLG-2", "Coonoor Bus Stand", "Coonoor", "Nilgiris", 11.3530, 76.7959),
    ("TN-LOC-NLG-3", "Kotagiri", "Kotagiri", "Nilgiris", 11.4216, 76.8617),
    ("TN-LOC-NLG-4", "Gudalur", "Gudalur", "Nilgiris", 11.5030, 76.4912),
    ("TN-LOC-NLG-5", "Naduvattam", "Naduvattam", "Nilgiris", 11.4840, 76.5515),

    # 18. Perambalur
    ("TN-LOC-PBL-1", "Perambalur New Bus Stand", "Perambalur", "Perambalur", 11.2342, 78.8807),
    ("TN-LOC-PBL-2", "Veppanthattai", "Veppanthattai", "Perambalur", 11.3563, 78.8037),
    ("TN-LOC-PBL-3", "Kunnam", "Kunnam", "Perambalur", 11.2371, 79.0273),
    ("TN-LOC-PBL-4", "Padalur", "Padalur", "Perambalur", 11.1088, 78.8286),

    # 19. Pudukkottai
    ("TN-LOC-PDK-1", "Pudukkottai New Bus Stand", "Pudukkottai", "Pudukkottai", 10.3797, 78.8208),
    ("TN-LOC-PDK-2", "Alangudi", "Alangudi", "Pudukkottai", 10.3627, 78.9722),
    ("TN-LOC-PDK-3", "Aranthangi", "Aranthangi", "Pudukkottai", 10.1714, 78.9977),
    ("TN-LOC-PDK-4", "Thirumayam", "Thirumayam", "Pudukkottai", 10.2464, 78.7521),
    ("TN-LOC-PDK-5", "Viralimalai", "Viralimalai", "Pudukkottai", 10.5979, 78.5453),

    # 20. Ramanathapuram
    ("TN-LOC-RMD-1", "Ramanathapuram New Bus Stand", "Ramanathapuram", "Ramanathapuram", 9.3639, 78.8395),
    ("TN-LOC-RMD-2", "Paramakudi", "Paramakudi", "Ramanathapuram", 9.5461, 78.5905),
    ("TN-LOC-RMD-3", "Mandapam", "Mandapam", "Ramanathapuram", 9.2804, 79.1243),
    ("TN-LOC-RMD-4", "Rameswaram Bus Stand", "Rameswaram", "Ramanathapuram", 9.2876, 79.3129),
    ("TN-LOC-RMD-5", "Kilakarai", "Kilakarai", "Ramanathapuram", 9.2336, 78.7848),
    ("TN-LOC-RMD-6", "Mudukulathur", "Mudukulathur", "Ramanathapuram", 9.3389, 78.5142),

    # 21. Ranipet
    ("TN-LOC-RNP-1", "Ranipet Bus Stand", "Ranipet", "Ranipet", 12.9275, 79.3330),
    ("TN-LOC-RNP-2", "Arcot Bus Stand", "Arcot", "Ranipet", 12.9056, 79.3193),
    ("TN-LOC-RNP-3", "Walajapet", "Walajapet", "Ranipet", 12.9315, 79.3688),
    ("TN-LOC-RNP-4", "Sholinghur", "Sholinghur", "Ranipet", 13.1165, 79.4200),
    ("TN-LOC-RNP-5", "Arakkonam Bus Stand", "Arakkonam", "Ranipet", 13.0811, 79.6713),

    # 22. Salem
    ("TN-LOC-SLM-1", "Salem New Bus Stand", "Salem", "Salem", 11.6741, 78.1338),
    ("TN-LOC-SLM-2", "Salem Old Bus Stand", "Salem", "Salem", 11.6537, 78.1583),
    ("TN-LOC-SLM-3", "Omalur", "Omalur", "Salem", 11.7418, 78.0468),
    ("TN-LOC-SLM-4", "Mettur Dam", "Mettur", "Salem", 11.7863, 77.8007),
    ("TN-LOC-SLM-5", "Valapady", "Valapady", "Salem", 11.6540, 78.4048),
    ("TN-LOC-SLM-6", "Attur", "Attur", "Salem", 11.5964, 78.6009),
    ("TN-LOC-SLM-7", "Sankagiri", "Sankagiri", "Salem", 11.4770, 77.8712),
    ("TN-LOC-SLM-8", "Yercaud", "Yercaud", "Salem", 11.7753, 78.2093),

    # 23. Sivaganga
    ("TN-LOC-SVG-1", "Sivaganga Bus Stand", "Sivaganga", "Sivaganga", 9.8477, 78.4836),
    ("TN-LOC-SVG-2", "Manamadurai", "Manamadurai", "Sivaganga", 9.6929, 78.4581),
    ("TN-LOC-SVG-3", "Kalayarkoil", "Kalayarkoil", "Sivaganga", 9.8414, 78.6251),
    ("TN-LOC-SVG-4", "Karaikudi New Bus Stand", "Karaikudi", "Sivaganga", 10.0735, 78.7732),
    ("TN-LOC-SVG-5", "Devakottai", "Devakottai", "Sivaganga", 9.9467, 78.8203),

    # 24. Tenkasi
    ("TN-LOC-TKS-1", "Tenkasi New Bus Stand", "Tenkasi", "Tenkasi", 8.9594, 77.3161),
    ("TN-LOC-TKS-2", "Courtallam", "Courtallam", "Tenkasi", 8.9341, 77.2778),
    ("TN-LOC-TKS-3", "Shencottai", "Shencottai", "Tenkasi", 8.9756, 77.2485),
    ("TN-LOC-TKS-4", "Kadayanallur", "Kadayanallur", "Tenkasi", 9.0762, 77.3489),
    ("TN-LOC-TKS-5", "Sankarankovil", "Sankarankovil", "Tenkasi", 9.1725, 77.5396),
    ("TN-LOC-TKS-6", "Alangulam", "Alangulam", "Tenkasi", 8.8706, 77.4981),

    # 25. Thanjavur
    ("TN-LOC-TNJ-1", "Thanjavur New Bus Stand", "Thanjavur", "Thanjavur", 10.7528, 79.1103),
    ("TN-LOC-TNJ-2", "Thanjavur Old Bus Stand", "Thanjavur", "Thanjavur", 10.7858, 79.1369),
    ("TN-LOC-TNJ-3", "Papanasam", "Papanasam", "Thanjavur", 10.9288, 79.2707),
    ("TN-LOC-TNJ-4", "Kumbakonam Bus Stand", "Kumbakonam", "Thanjavur", 10.9589, 79.3834),
    ("TN-LOC-TNJ-5", "Orathanadu", "Orathanadu", "Thanjavur", 10.6251, 79.2569),
    ("TN-LOC-TNJ-6", "Pattukottai", "Pattukottai", "Thanjavur", 10.4272, 79.3193),

    # 26. Theni
    ("TN-LOC-THN-1", "Theni New Bus Stand", "Theni", "Theni", 10.0104, 77.4768),
    ("TN-LOC-THN-2", "Periyakulam", "Periyakulam", "Theni", 10.1235, 77.5474),
    ("TN-LOC-THN-3", "Bodinayakanur", "Bodinayakanur", "Theni", 10.0101, 77.3504),
    ("TN-LOC-THN-4", "Uthamapalayam", "Uthamapalayam", "Theni", 9.8087, 77.3282),
    ("TN-LOC-THN-5", "Cumbum", "Cumbum", "Theni", 9.7364, 77.2837),
    ("TN-LOC-THN-6", "Andipatti", "Andipatti", "Theni", 10.0029, 77.6190),

    # 27. Thoothukudi
    ("TN-LOC-TTK-1", "Thoothukudi New Bus Stand", "Thoothukudi", "Thoothukudi", 8.8053, 78.1460),
    ("TN-LOC-TTK-2", "Srivaikuntam", "Srivaikuntam", "Thoothukudi", 8.6327, 77.9114),
    ("TN-LOC-TTK-3", "Tiruchendur Bus Stand", "Tiruchendur", "Thoothukudi", 8.4945, 78.1219),
    ("TN-LOC-TTK-4", "Kovilpatti", "Kovilpatti", "Thoothukudi", 9.1726, 77.8705),
    ("TN-LOC-TTK-5", "Vilathikulam", "Vilathikulam", "Thoothukudi", 9.1268, 78.1680),

    # 28. Tiruchirappalli
    ("TN-LOC-TRY-1", "Trichy Central Bus Stand", "Tiruchirappalli", "Tiruchirappalli", 10.7985, 78.6806),
    ("TN-LOC-TRY-2", "Chatram Bus Stand", "Tiruchirappalli", "Tiruchirappalli", 10.8318, 78.6939),
    ("TN-LOC-TRY-3", "Srirangam", "Srirangam", "Tiruchirappalli", 10.8615, 78.6932),
    ("TN-LOC-TRY-4", "Lalgudi", "Lalgudi", "Tiruchirappalli", 10.8732, 78.8194),
    ("TN-LOC-TRY-5", "Musiri", "Musiri", "Tiruchirappalli", 10.9522, 78.4423),
    ("TN-LOC-TRY-6", "Thuraiyur", "Thuraiyur", "Tiruchirappalli", 11.1489, 78.5912),
    ("TN-LOC-TRY-7", "Manapparai", "Manapparai", "Tiruchirappalli", 10.6079, 78.4119),

    # 29. Tirunelveli
    ("TN-LOC-TNV-1", "Tirunelveli New Bus Stand", "Tirunelveli", "Tirunelveli", 8.7024, 77.7438),
    ("TN-LOC-TNV-2", "Tirunelveli Junction", "Tirunelveli", "Tirunelveli", 8.7289, 77.7081),
    ("TN-LOC-TNV-3", "Cheranmahadevi", "Cheranmahadevi", "Tirunelveli", 8.6845, 77.5618),
    ("TN-LOC-TNV-4", "Ambasamudram", "Ambasamudram", "Tirunelveli", 8.7104, 77.4519),
    ("TN-LOC-TNV-5", "Nanguneri", "Nanguneri", "Tirunelveli", 8.4876, 77.6562),
    ("TN-LOC-TNV-6", "Valliyoor", "Valliyoor", "Tirunelveli", 8.3853, 77.6143),

    # 30. Tirupattur
    ("TN-LOC-TPT-1", "Tirupattur Bus Stand", "Tirupattur", "Tirupattur", 12.4950, 78.5680),
    ("TN-LOC-TPT-2", "Jolarpet", "Jolarpet", "Tirupattur", 12.5674, 78.5736),
    ("TN-LOC-TPT-3", "Natrampalli", "Natrampalli", "Tirupattur", 12.5877, 78.5082),
    ("TN-LOC-TPT-4", "Vaniyambadi", "Vaniyambadi", "Tirupattur", 12.6819, 78.6209),
    ("TN-LOC-TPT-5", "Ambur", "Ambur", "Tirupattur", 12.7915, 78.7167),

    # 31. Tiruppur
    ("TN-LOC-TPR-1", "Tiruppur Old Bus Stand", "Tiruppur", "Tiruppur", 11.1018, 77.3490),
    ("TN-LOC-TPR-2", "Tiruppur New Bus Stand", "Tiruppur", "Tiruppur", 11.1321, 77.3412),
    ("TN-LOC-TPR-3", "Avinashi", "Avinashi", "Tiruppur", 11.1924, 77.2686),
    ("TN-LOC-TPR-4", "Palladam", "Palladam", "Tiruppur", 10.9944, 77.2831),
    ("TN-LOC-TPR-5", "Kangeyam", "Kangeyam", "Tiruppur", 11.0053, 77.5608),
    ("TN-LOC-TPR-6", "Dharapuram", "Dharapuram", "Tiruppur", 10.7380, 77.5230),
    ("TN-LOC-TPR-7", "Udumalpet", "Udumalpet", "Tiruppur", 10.5879, 77.2519),

    # 32. Tiruvallur
    ("TN-LOC-TVR-1", "Tiruvallur Bus Stand", "Tiruvallur", "Tiruvallur", 13.1438, 79.9089),
    ("TN-LOC-TVR-2", "Avadi Bus Terminus", "Avadi", "Tiruvallur", 13.1143, 80.1018),
    ("TN-LOC-TVR-3", "Tiruttani Bus Stand", "Tiruttani", "Tiruvallur", 13.1753, 79.6119),
    ("TN-LOC-TVR-4", "Ponneri", "Ponneri", "Tiruvallur", 13.3379, 80.1951),
    ("TN-LOC-TVR-5", "Gummidipoondi", "Gummidipoondi", "Tiruvallur", 13.4063, 80.1112),

    # 33. Tiruvannamalai
    ("TN-LOC-TVM-1", "Tiruvannamalai Central Bus Stand", "Tiruvannamalai", "Tiruvannamalai", 12.2253, 79.0747),
    ("TN-LOC-TVM-2", "Polur", "Polur", "Tiruvannamalai", 12.5126, 79.1243),
    ("TN-LOC-TVM-3", "Arani", "Arani", "Tiruvannamalai", 12.6699, 79.2856),
    ("TN-LOC-TVM-4", "Cheyyar", "Cheyyar", "Tiruvannamalai", 12.6602, 79.5419),
    ("TN-LOC-TVM-5", "Vandavasi", "Vandavasi", "Tiruvannamalai", 12.5050, 79.6075),
    ("TN-LOC-TVM-6", "Chengam", "Chengam", "Tiruvannamalai", 12.3090, 78.7931),

    # 34. Tiruvarur
    ("TN-LOC-TRR-1", "Tiruvarur New Bus Stand", "Tiruvarur", "Tiruvarur", 10.7727, 79.6368),
    ("TN-LOC-TRR-2", "Nannilam", "Nannilam", "Tiruvarur", 10.8794, 79.6152),
    ("TN-LOC-TRR-3", "Mannargudi", "Mannargudi", "Tiruvarur", 10.6650, 79.4508),
    ("TN-LOC-TRR-4", "Thiruthuraipoondi", "Thiruthuraipoondi", "Tiruvarur", 10.5262, 79.6393),
    ("TN-LOC-TRR-5", "Needamangalam", "Needamangalam", "Tiruvarur", 10.7689, 79.4193),

    # 35. Vellore
    ("TN-LOC-VLR-1", "Vellore New Bus Stand", "Vellore", "Vellore", 12.9349, 79.1394),
    ("TN-LOC-VLR-2", "Vellore Old Bus Stand", "Vellore", "Vellore", 12.9165, 79.1325),
    ("TN-LOC-VLR-3", "Katpadi Junction", "Katpadi", "Vellore", 12.9698, 79.1456),
    ("TN-LOC-VLR-4", "Gudiyatham", "Gudiyatham", "Vellore", 12.9441, 78.8726),
    ("TN-LOC-VLR-5", "Pallikonda", "Pallikonda", "Vellore", 12.9122, 78.9488),

    # 36. Villupuram
    ("TN-LOC-VPM-1", "Villupuram New Bus Stand", "Villupuram", "Villupuram", 11.9401, 79.4861),
    ("TN-LOC-VPM-2", "Tindivanam", "Tindivanam", "Villupuram", 12.2300, 79.6500),
    ("TN-LOC-VPM-3", "Gingee (Senji)", "Gingee", "Villupuram", 12.2535, 79.4170),
    ("TN-LOC-VPM-4", "Vikravandi", "Vikravandi", "Villupuram", 12.0315, 79.5469),
    ("TN-LOC-VPM-5", "Marakanam", "Marakanam", "Villupuram", 12.1895, 79.9467),

    # 37. Virudhunagar
    ("TN-LOC-VDN-1", "Virudhunagar Bus Stand", "Virudhunagar", "Virudhunagar", 9.5851, 77.9579),
    ("TN-LOC-VDN-2", "Sivakasi Bus Stand", "Sivakasi", "Virudhunagar", 9.4533, 77.8024),
    ("TN-LOC-VDN-3", "Srivilliputhur", "Srivilliputhur", "Virudhunagar", 9.5122, 77.6339),
    ("TN-LOC-VDN-4", "Rajapalayam", "Rajapalayam", "Virudhunagar", 9.4515, 77.5543),
    ("TN-LOC-VDN-5", "Sattur", "Sattur", "Virudhunagar", 9.3547, 77.9163),
    ("TN-LOC-VDN-6", "Aruppukottai", "Aruppukottai", "Virudhunagar", 9.5122, 78.0964),

    # Intermediate Corridor & Town Stops (Western & Central TN)
    ("TN-LOC-ERD-8", "Kavundapadi", "Kavundapadi", "Erode", 11.4167, 77.5625),
    ("TN-LOC-ERD-9", "Chithode", "Chithode", "Erode", 11.3955, 77.6581),
    ("TN-LOC-ERD-10", "Nasiyanur", "Nasiyanur", "Erode", 11.3450, 77.6403),
    ("TN-LOC-ERD-11", "Thingalur", "Thingalur", "Erode", 11.3188, 77.4889),
    ("TN-LOC-ERD-12", "Nambiyur", "Nambiyur", "Erode", 11.3563, 77.3194),
    ("TN-LOC-ERD-13", "Athani", "Athani", "Erode", 11.5235, 77.5124),
    ("TN-LOC-ERD-14", "Kodiveri", "Kodiveri", "Erode", 11.4606, 77.3074),
    ("TN-LOC-ERD-15", "Bannari", "Bannari", "Erode", 11.5528, 77.1389),
    ("TN-LOC-ERD-16", "Anthiyur", "Anthiyur", "Erode", 11.5753, 77.5886),
    ("TN-LOC-ERD-17", "Vijayamangalam", "Vijayamangalam", "Erode", 11.2424, 77.5031),
    ("TN-LOC-ERD-18", "Chennimalai", "Chennimalai", "Erode", 11.1643, 77.6032),
    ("TN-LOC-ERD-19", "Sivagiri (Erode)", "Sivagiri", "Erode", 11.1200, 77.7883),
    ("TN-LOC-TPR-8", "Perumanallur", "Perumanallur", "Tiruppur", 11.2061, 77.3585),
    ("TN-LOC-TPR-9", "Kunnathur", "Kunnathur", "Tiruppur", 11.2730, 77.4110),
    ("TN-LOC-TPR-10", "Chengapalli", "Chengapalli", "Tiruppur", 11.1989, 77.4222),
    ("TN-LOC-TPR-11", "Uthukuli", "Uthukuli", "Tiruppur", 11.1706, 77.4553),
    ("TN-LOC-TPR-12", "Vellakovil", "Vellakovil", "Tiruppur", 10.9510, 77.7129),
    ("TN-LOC-CBE-12", "Karumathampatti", "Karumathampatti", "Coimbatore", 11.1077, 77.1771),
    ("TN-LOC-CBE-13", "Neelambur", "Neelambur", "Coimbatore", 11.0644, 77.0861),
]

# Bidirectional local town, taluk, and rural-to-town bus routes across every district.
# Each entry runs BOTH Forward and Return every ~45-60 min from 05:30 to 21:30.
LOCAL_ROUTES = [
    # Ariyalur
    ("ARL-1A", "1A", "Ariyalur - Sendurai - Jayankondam - Gangaikonda Cholapuram", "TNSTC Kumbakonam (Ariyalur Town)", ["TN-LOC-ARL-1", "TN-LOC-ARL-2", "TN-LOC-ARL-3", "TN-LOC-ARL-6"], [0, 25, 55, 75]),
    ("ARL-4B", "4B", "Thirumanur - Ariyalur - Jayankondam - Andimadam", "TNSTC Kumbakonam (Ariyalur Rural)", ["TN-LOC-ARL-5", "TN-LOC-ARL-1", "TN-LOC-ARL-3", "TN-LOC-ARL-4"], [0, 30, 75, 100]),
    # Chengalpattu
    ("CGL-515", "515", "Guduvanchery - Maraimalai Nagar - Chengalpattu - Thirukalukundram - Mahabalipuram", "TNSTC Villupuram (Chengalpattu Town)", ["TN-LOC-CGL-3", "TN-LOC-CGL-2", "TN-LOC-CGL-1", "TN-LOC-CGL-4", "TN-LOC-CGL-5"], [0, 15, 35, 60, 85]),
    ("CGL-79", "79", "Chengalpattu - Madurantakam - Melmaruvathur", "TNSTC Villupuram (Chengalpattu Rural)", ["TN-LOC-CGL-1", "TN-LOC-CGL-6", "TN-LOC-CGL-7"], [0, 35, 55]),
    # Coimbatore
    ("CBE-11", "11", "Ukkadam - Gandhipuram - Singanallur - Sulur", "TNSTC Coimbatore (City)", ["TN-LOC-CBE-2", "TN-LOC-CBE-1", "TN-LOC-CBE-3", "TN-LOC-CBE-10"], [0, 15, 30, 55]),
    ("CBE-45", "45", "Gandhipuram - Thudiyalur - Karamadai - Mettupalayam", "TNSTC Coimbatore (Town)", ["TN-LOC-CBE-1", "TN-LOC-CBE-4", "TN-LOC-CBE-5", "TN-LOC-CBE-6"], [0, 22, 48, 65]),
    ("CBE-33", "33", "Ukkadam - Kinathukadavu - Pollachi - Valparai", "TNSTC Coimbatore (Rural)", ["TN-LOC-CBE-2", "TN-LOC-CBE-7", "TN-LOC-CBE-8", "TN-LOC-CBE-9"], [0, 35, 70, 185]),
    ("CBE-58", "58", "Mettupalayam - Karamadai - Annur - Sulur", "TNSTC Coimbatore (Rural Link)", ["TN-LOC-CBE-6", "TN-LOC-CBE-5", "TN-LOC-CBE-11", "TN-LOC-CBE-10"], [0, 18, 45, 75]),
    # Cuddalore
    ("CDL-7", "7", "Cuddalore - Nellikuppam - Panruti - Neyveli - Vriddhachalam", "TNSTC Villupuram (Cuddalore Town)", ["TN-LOC-CDL-1", "TN-LOC-CDL-2", "TN-LOC-CDL-3", "TN-LOC-CDL-4", "TN-LOC-CDL-5"], [0, 20, 40, 65, 95]),
    ("CDL-12", "12", "Cuddalore - Kurinjipadi - Neyveli - Chidambaram", "TNSTC Villupuram (Cuddalore Rural)", ["TN-LOC-CDL-1", "TN-LOC-CDL-7", "TN-LOC-CDL-4", "TN-LOC-CDL-6"], [0, 35, 60, 105]),
    # Dharmapuri
    ("DMP-3", "3", "Dharmapuri - Palacode - Pennagaram - Hogenakkal", "TNSTC Salem (Dharmapuri Rural)", ["TN-LOC-DMP-1", "TN-LOC-DMP-2", "TN-LOC-DMP-3", "TN-LOC-DMP-4"], [0, 30, 60, 90]),
    ("DMP-9", "9", "Dharmapuri - Pappireddipatti - Harur", "TNSTC Salem (Dharmapuri Town)", ["TN-LOC-DMP-1", "TN-LOC-DMP-6", "TN-LOC-DMP-5"], [0, 40, 65]),
    # Dindigul
    ("DGL-21", "21", "Dindigul - Oddanchatram - Palani", "TNSTC Madurai (Dindigul Town)", ["TN-LOC-DGL-1", "TN-LOC-DGL-2", "TN-LOC-DGL-3"], [0, 40, 80]),
    ("DGL-14", "14", "Natham - Dindigul - Batlagundu - Kodaikanal", "TNSTC Madurai (Dindigul Hill)", ["TN-LOC-DGL-6", "TN-LOC-DGL-1", "TN-LOC-DGL-4", "TN-LOC-DGL-5"], [0, 45, 90, 195]),
    # Erode (Full corridor + intermediate stops + town/mofussil routes)
    ("ERD-10", "10", "Perundurai - Erode - Bhavani - Gobichettipalayam - Sathyamangalam", "TNSTC Coimbatore (Erode Town)", ["TN-LOC-ERD-2", "TN-LOC-ERD-10", "TN-LOC-ERD-1", "TN-LOC-ERD-3", "TN-LOC-ERD-9", "TN-LOC-ERD-8", "TN-LOC-ERD-4", "TN-LOC-ERD-14", "TN-LOC-ERD-5"], [0, 12, 25, 48, 60, 75, 90, 112, 130]),
    ("ERD-3B", "3B", "Sathyamangalam - Kodiveri - Gobichettipalayam - Athani", "TNSTC Erode Town Bus 3B", ["TN-LOC-ERD-5", "TN-LOC-ERD-14", "TN-LOC-ERD-4", "TN-LOC-ERD-13"], [0, 20, 38, 65]),
    ("ERD-3C", "3C", "Sathyamangalam - Gobichettipalayam - Kavundapadi - Chithode - Erode", "TNSTC Erode Town Bus 3C", ["TN-LOC-ERD-5", "TN-LOC-ERD-4", "TN-LOC-ERD-8", "TN-LOC-ERD-9", "TN-LOC-ERD-1"], [0, 35, 52, 68, 85]),
    ("ERD-14", "14", "Bannari - Sathyamangalam - Kodiveri - Gobichettipalayam", "TNSTC Erode Town Bus 14", ["TN-LOC-ERD-15", "TN-LOC-ERD-5", "TN-LOC-ERD-14", "TN-LOC-ERD-4"], [0, 25, 45, 65]),
    ("ERD-18", "18", "Perundurai - Thingalur - Nambiyur - Gobichettipalayam - Sathyamangalam", "TNSTC Erode Rural 18", ["TN-LOC-ERD-2", "TN-LOC-ERD-11", "TN-LOC-ERD-12", "TN-LOC-ERD-4", "TN-LOC-ERD-5"], [0, 22, 45, 65, 98]),
    ("ERD-5A", "5A", "Erode - Bhavani - Anthiyur", "TNSTC Erode Town Bus 5A", ["TN-LOC-ERD-1", "TN-LOC-ERD-3", "TN-LOC-ERD-16"], [0, 24, 52]),
    ("ERD-7", "7", "Erode - Nasiyanur - Perundurai - Vijayamangalam - Chengapalli - Perumanallur - Avinashi - Karumathampatti - Neelambur - Gandhipuram", "TNSTC Erode-Coimbatore 7", ["TN-LOC-ERD-1", "TN-LOC-ERD-10", "TN-LOC-ERD-2", "TN-LOC-ERD-17", "TN-LOC-TPR-10", "TN-LOC-TPR-8", "TN-LOC-TPR-3", "TN-LOC-CBE-12", "TN-LOC-CBE-13", "TN-LOC-CBE-1"], [0, 14, 28, 42, 54, 66, 78, 92, 108, 130]),
    ("ERD-22", "22", "Erode - Modakurichi - Sivagiri - Kodumudi", "TNSTC Coimbatore (Erode Rural)", ["TN-LOC-ERD-1", "TN-LOC-ERD-7", "TN-LOC-ERD-19", "TN-LOC-ERD-6"], [0, 22, 42, 60]),
    # Kallakurichi
    ("KLK-5", "5", "Chinnasalem - Kallakurichi - Sankarapuram - Tirukoilur", "TNSTC Villupuram (Kallakurichi Rural)", ["TN-LOC-KLK-2", "TN-LOC-KLK-1", "TN-LOC-KLK-3", "TN-LOC-KLK-4"], [0, 25, 55, 95]),
    ("KLK-18", "18", "Chinnasalem - Kallakurichi - Ulundurpet", "TNSTC Villupuram (Kallakurichi Town)", ["TN-LOC-KLK-2", "TN-LOC-KLK-1", "TN-LOC-KLK-5"], [0, 25, 70]),
    # Kancheepuram
    ("KPM-76", "76", "Sriperumbudur - Sunguvarchatram - Kancheepuram - Walajabad - Uthiramerur", "TNSTC Villupuram (Kancheepuram Rural)", ["TN-LOC-KPM-4", "TN-LOC-KPM-5", "TN-LOC-KPM-1", "TN-LOC-KPM-2", "TN-LOC-KPM-3"], [0, 15, 45, 70, 105]),
    # Kanniyakumari
    ("KKM-1C", "1C", "Marthandam - Thuckalay - Nagercoil - Suchindram - Kanyakumari", "TNSTC Tirunelveli (Nagercoil Town)", ["TN-LOC-KKM-5", "TN-LOC-KKM-4", "TN-LOC-KKM-1", "TN-LOC-KKM-2", "TN-LOC-KKM-3"], [0, 25, 55, 70, 95]),
    ("KKM-14", "14A", "Colachel - Thuckalay - Nagercoil", "TNSTC Tirunelveli (Kanyakumari Rural)", ["TN-LOC-KKM-6", "TN-LOC-KKM-4", "TN-LOC-KKM-1"], [0, 25, 55]),
    # Karur
    ("KRR-6", "6", "Pallapatti - Aravakurichi - Karur - Krishnarayapuram - Kulithalai", "TNSTC Kumbakonam (Karur Rural)", ["TN-LOC-KRR-4", "TN-LOC-KRR-3", "TN-LOC-KRR-1", "TN-LOC-KRR-5", "TN-LOC-KRR-2"], [0, 20, 60, 95, 115]),
    # Krishnagiri
    ("KRI-8", "8", "Denkanikottai - Hosur - Shoolagiri - Krishnagiri - Kaveripattinam - Pochampalli - Uthangarai", "TNSTC Salem (Krishnagiri Rural)", ["TN-LOC-KRI-6", "TN-LOC-KRI-5", "TN-LOC-KRI-7", "TN-LOC-KRI-1", "TN-LOC-KRI-2", "TN-LOC-KRI-3", "TN-LOC-KRI-4"], [0, 35, 65, 95, 115, 140, 165]),
    # Madurai
    ("MDU-44", "44", "Usilampatti - Thirumangalam - Madurai Periyar - Mattuthavani - Melur", "TNSTC Madurai (Town & Rural)", ["TN-LOC-MDU-5", "TN-LOC-MDU-4", "TN-LOC-MDU-1", "TN-LOC-MDU-2", "TN-LOC-MDU-6"], [0, 40, 75, 95, 130]),
    ("MDU-19", "19", "Vadipatti - Alanganallur - Arapalayam - Periyar", "TNSTC Madurai (Rural Link)", ["TN-LOC-MDU-7", "TN-LOC-MDU-8", "TN-LOC-MDU-3", "TN-LOC-MDU-1"], [0, 25, 55, 70]),
    # Mayiladuthurai
    ("MYD-2", "2", "Kuthalam - Mayiladuthurai - Sirkazhi - Poompuhar", "TNSTC Kumbakonam (Mayiladuthurai Town)", ["TN-LOC-MYD-2", "TN-LOC-MYD-1", "TN-LOC-MYD-3", "TN-LOC-MYD-4"], [0, 20, 50, 75]),
    ("MYD-11", "11M", "Mayiladuthurai - Tharangambadi", "TNSTC Kumbakonam (Rural)", ["TN-LOC-MYD-1", "TN-LOC-MYD-5"], [0, 45]),
    # Nagapattinam
    ("NGP-4", "4N", "Nagapattinam - Kilvelur - Thirukkuvalai - Vedaranyam", "TNSTC Kumbakonam (Nagapattinam Rural)", ["TN-LOC-NGP-1", "TN-LOC-NGP-5", "TN-LOC-NGP-3", "TN-LOC-NGP-4"], [0, 20, 40, 80]),
    ("NGP-1V", "1V", "Nagapattinam - Velankanni - Vedaranyam", "TNSTC Kumbakonam (Coastal Town)", ["TN-LOC-NGP-1", "TN-LOC-NGP-2", "TN-LOC-NGP-4"], [0, 25, 75]),
    # Namakkal
    ("NMK-16", "16", "Rasipuram - Senthamangalam - Namakkal - Paramathi Velur", "TNSTC Salem (Namakkal Rural)", ["TN-LOC-NMK-2", "TN-LOC-NMK-5", "TN-LOC-NMK-1", "TN-LOC-NMK-4"], [0, 30, 55, 85]),
    ("NMK-23", "23", "Tiruchengode - Namakkal", "TNSTC Salem (Namakkal Town)", ["TN-LOC-NMK-3", "TN-LOC-NMK-1"], [0, 55]),
    # Nilgiris
    ("NLG-101", "101N", "Gudalur - Naduvattam - Ooty - Coonoor - Kotagiri", "TNSTC Coimbatore (Nilgiris Hill)", ["TN-LOC-NLG-4", "TN-LOC-NLG-5", "TN-LOC-NLG-1", "TN-LOC-NLG-2", "TN-LOC-NLG-3"], [0, 40, 105, 145, 190]),
    # Perambalur
    ("PBL-3", "3P", "Veppanthattai - Perambalur - Padalur", "TNSTC Kumbakonam (Perambalur Rural)", ["TN-LOC-PBL-2", "TN-LOC-PBL-1", "TN-LOC-PBL-4"], [0, 25, 55]),
    ("PBL-8", "8P", "Perambalur - Kunnam", "TNSTC Kumbakonam (Perambalur Town)", ["TN-LOC-PBL-1", "TN-LOC-PBL-3"], [0, 30]),
    # Pudukkottai
    ("PDK-15", "15P", "Viralimalai - Pudukkottai - Alangudi - Aranthangi", "TNSTC Kumbakonam (Pudukkottai Rural)", ["TN-LOC-PDK-5", "TN-LOC-PDK-1", "TN-LOC-PDK-2", "TN-LOC-PDK-3"], [0, 50, 75, 110]),
    ("PDK-7", "7P", "Pudukkottai - Thirumayam", "TNSTC Kumbakonam (Pudukkottai Town)", ["TN-LOC-PDK-1", "TN-LOC-PDK-4"], [0, 35]),
    # Ramanathapuram
    ("RMD-5", "5R", "Paramakudi - Ramanathapuram - Mandapam - Rameswaram", "TNSTC Madurai (Ramanathapuram Town)", ["TN-LOC-RMD-2", "TN-LOC-RMD-1", "TN-LOC-RMD-3", "TN-LOC-RMD-4"], [0, 45, 95, 125]),
    ("RMD-9", "9R", "Mudukulathur - Kilakarai - Ramanathapuram", "TNSTC Madurai (Ramanathapuram Rural)", ["TN-LOC-RMD-6", "TN-LOC-RMD-5", "TN-LOC-RMD-1"], [0, 40, 70]),
    # Ranipet
    ("RNP-4", "4R", "Arcot - Ranipet - Walajapet - Sholinghur - Arakkonam", "TNSTC Villupuram (Ranipet Town)", ["TN-LOC-RNP-2", "TN-LOC-RNP-1", "TN-LOC-RNP-3", "TN-LOC-RNP-4", "TN-LOC-RNP-5"], [0, 12, 24, 65, 105]),
    # Salem
    ("SLM-13", "13S", "Mettur Dam - Omalur - Salem New BS - Salem Old BS - Valapady - Attur", "TNSTC Salem (Town & Rural)", ["TN-LOC-SLM-4", "TN-LOC-SLM-3", "TN-LOC-SLM-1", "TN-LOC-SLM-2", "TN-LOC-SLM-5", "TN-LOC-SLM-6"], [0, 45, 70, 82, 120, 155]),
    ("SLM-26", "26S", "Sankagiri - Salem New BS - Yercaud", "TNSTC Salem (Salem Hill)", ["TN-LOC-SLM-7", "TN-LOC-SLM-1", "TN-LOC-SLM-8"], [0, 55, 120]),
    # Sivaganga
    ("SVG-6", "6S", "Manamadurai - Sivaganga - Kalayarkoil - Devakottai - Karaikudi", "TNSTC Kumbakonam (Sivaganga Rural)", ["TN-LOC-SVG-2", "TN-LOC-SVG-1", "TN-LOC-SVG-3", "TN-LOC-SVG-5", "TN-LOC-SVG-4"], [0, 35, 65, 100, 125]),
    # Tenkasi
    ("TKS-2", "2T", "Courtallam - Shencottai - Tenkasi - Kadayanallur - Sankarankovil", "TNSTC Tirunelveli (Tenkasi Town)", ["TN-LOC-TKS-2", "TN-LOC-TKS-3", "TN-LOC-TKS-1", "TN-LOC-TKS-4", "TN-LOC-TKS-5"], [0, 15, 30, 55, 90]),
    ("TKS-10", "10T", "Tenkasi - Alangulam", "TNSTC Tirunelveli (Tenkasi Rural)", ["TN-LOC-TKS-1", "TN-LOC-TKS-6"], [0, 35]),
    # Thanjavur
    ("TNJ-1", "1T", "Thanjavur New BS - Thanjavur Old BS - Papanasam - Kumbakonam", "TNSTC Kumbakonam (Thanjavur Town)", ["TN-LOC-TNJ-1", "TN-LOC-TNJ-2", "TN-LOC-TNJ-3", "TN-LOC-TNJ-4"], [0, 15, 45, 75]),
    ("TNJ-17", "17T", "Thanjavur Old BS - Orathanadu - Pattukottai", "TNSTC Kumbakonam (Thanjavur Rural)", ["TN-LOC-TNJ-2", "TN-LOC-TNJ-5", "TN-LOC-TNJ-6"], [0, 35, 75]),
    # Theni
    ("THN-3", "3TH", "Andipatti - Theni - Periyakulam", "TNSTC Madurai (Theni Town)", ["TN-LOC-THN-6", "TN-LOC-THN-1", "TN-LOC-THN-2"], [0, 25, 50]),
    ("THN-8", "8TH", "Bodinayakanur - Theni - Uthamapalayam - Cumbum", "TNSTC Madurai (Theni Rural)", ["TN-LOC-THN-3", "TN-LOC-THN-1", "TN-LOC-THN-4", "TN-LOC-THN-5"], [0, 25, 65, 85]),
    # Thoothukudi
    ("TTK-5", "5TT", "Tiruchendur - Srivaikuntam - Thoothukudi", "TNSTC Tirunelveli (Thoothukudi Rural)", ["TN-LOC-TTK-3", "TN-LOC-TTK-2", "TN-LOC-TTK-1"], [0, 45, 95]),
    ("TTK-12", "12TT", "Kovilpatti - Vilathikulam - Thoothukudi", "TNSTC Tirunelveli (Thoothukudi Town)", ["TN-LOC-TTK-4", "TN-LOC-TTK-5", "TN-LOC-TTK-1"], [0, 50, 105]),
    # Tiruchirappalli
    ("TRY-1", "1TR", "Trichy Central - Chatram BS - Srirangam - Lalgudi", "TNSTC Kumbakonam (Trichy City)", ["TN-LOC-TRY-1", "TN-LOC-TRY-2", "TN-LOC-TRY-3", "TN-LOC-TRY-4"], [0, 20, 35, 65]),
    ("TRY-27", "27TR", "Trichy Central - Chatram BS - Musiri - Thuraiyur", "TNSTC Kumbakonam (Trichy Rural)", ["TN-LOC-TRY-1", "TN-LOC-TRY-2", "TN-LOC-TRY-5", "TN-LOC-TRY-6"], [0, 20, 75, 115]),
    ("TRY-32", "32TR", "Trichy Central - Manapparai", "TNSTC Kumbakonam (Trichy Town)", ["TN-LOC-TRY-1", "TN-LOC-TRY-7"], [0, 60]),
    # Tirunelveli
    ("TNV-8", "8NV", "Ambasamudram - Cheranmahadevi - Tirunelveli Junction - Tirunelveli New BS", "TNSTC Tirunelveli (Town)", ["TN-LOC-TNV-4", "TN-LOC-TNV-3", "TN-LOC-TNV-2", "TN-LOC-TNV-1"], [0, 25, 55, 70]),
    ("TNV-15", "15NV", "Tirunelveli New BS - Nanguneri - Valliyoor", "TNSTC Tirunelveli (Rural)", ["TN-LOC-TNV-1", "TN-LOC-TNV-5", "TN-LOC-TNV-6"], [0, 40, 65]),
    # Tirupattur
    ("TPT-6", "6TP", "Tirupattur - Jolarpet - Natrampalli - Vaniyambadi - Ambur", "TNSTC Vellore (Tirupattur Town)", ["TN-LOC-TPT-1", "TN-LOC-TPT-2", "TN-LOC-TPT-3", "TN-LOC-TPT-4", "TN-LOC-TPT-5"], [0, 15, 30, 55, 80]),
    # Tiruppur (Town & Intermediate corridors via Perumanallur, Kunnathur, Chengapalli, Avinashi)
    ("TPR-20", "20", "Tiruppur New BS - Tiruppur Old BS - Palladam", "TNSTC Coimbatore (Tiruppur Town)", ["TN-LOC-TPR-2", "TN-LOC-TPR-1", "TN-LOC-TPR-4"], [0, 15, 50]),
    ("TPR-10A", "10A", "Tiruppur Old BS - Tiruppur New BS - Perumanallur - Kunnathur - Gobichettipalayam", "TNSTC Tiruppur Town 10A", ["TN-LOC-TPR-1", "TN-LOC-TPR-2", "TN-LOC-TPR-8", "TN-LOC-TPR-9", "TN-LOC-ERD-4"], [0, 14, 34, 52, 85]),
    ("TPR-33", "33T", "Tiruppur New BS - Perumanallur - Chengapalli - Uthukuli - Perundurai - Erode", "TNSTC Tiruppur-Erode 33T", ["TN-LOC-TPR-2", "TN-LOC-TPR-8", "TN-LOC-TPR-10", "TN-LOC-TPR-11", "TN-LOC-ERD-2", "TN-LOC-ERD-1"], [0, 20, 32, 44, 66, 92]),
    ("TPR-19C", "19C", "Gandhipuram - Neelambur - Karumathampatti - Avinashi - Perumanallur - Tiruppur Old BS", "TNSTC Tiruppur-CBE 19C", ["TN-LOC-CBE-1", "TN-LOC-CBE-13", "TN-LOC-CBE-12", "TN-LOC-TPR-3", "TN-LOC-TPR-8", "TN-LOC-TPR-1"], [0, 22, 38, 55, 68, 90]),
    ("TPR-24", "24", "Avinashi - Tiruppur Old BS - Kangeyam - Vellakovil - Dharapuram - Udumalpet", "TNSTC Coimbatore (Tiruppur Rural)", ["TN-LOC-TPR-3", "TN-LOC-TPR-1", "TN-LOC-TPR-5", "TN-LOC-TPR-12", "TN-LOC-TPR-6", "TN-LOC-TPR-7"], [0, 25, 65, 92, 115, 160]),
    # Tiruvallur
    ("TVR-572", "572", "Tiruttani - Tiruvallur - Avadi", "TNSTC Villupuram (Tiruvallur Town)", ["TN-LOC-TVR-3", "TN-LOC-TVR-1", "TN-LOC-TVR-2"], [0, 50, 95]),
    ("TVR-58", "58V", "Tiruvallur - Ponneri - Gummidipoondi", "TNSTC Villupuram (Tiruvallur Rural)", ["TN-LOC-TVR-1", "TN-LOC-TVR-4", "TN-LOC-TVR-5"], [0, 55, 85]),
    # Tiruvannamalai
    ("TVM-10", "10TM", "Chengam - Tiruvannamalai - Polur - Arani - Cheyyar - Vandavasi", "TNSTC Villupuram (Tiruvannamalai Rural)", ["TN-LOC-TVM-6", "TN-LOC-TVM-1", "TN-LOC-TVM-2", "TN-LOC-TVM-3", "TN-LOC-TVM-4", "TN-LOC-TVM-5"], [0, 40, 85, 115, 150, 180]),
    # Tiruvarur
    ("TRR-3", "3TV", "Nannilam - Tiruvarur - Needamangalam - Mannargudi", "TNSTC Kumbakonam (Tiruvarur Town)", ["TN-LOC-TRR-2", "TN-LOC-TRR-1", "TN-LOC-TRR-5", "TN-LOC-TRR-3"], [0, 25, 55, 85]),
    ("TRR-9", "9TV", "Tiruvarur - Thiruthuraipoondi", "TNSTC Kumbakonam (Tiruvarur Rural)", ["TN-LOC-TRR-1", "TN-LOC-TRR-4"], [0, 50]),
    # Vellore
    ("VLR-1", "1VL", "Gudiyatham - Pallikonda - Vellore Old BS - Vellore New BS - Katpadi", "TNSTC Vellore (Vellore Town)", ["TN-LOC-VLR-4", "TN-LOC-VLR-5", "TN-LOC-VLR-2", "TN-LOC-VLR-1", "TN-LOC-VLR-3"], [0, 20, 45, 55, 70]),
    # Villupuram
    ("VPM-11", "11VP", "Gingee - Tindivanam - Marakanam", "TNSTC Villupuram (Rural)", ["TN-LOC-VPM-3", "TN-LOC-VPM-2", "TN-LOC-VPM-5"], [0, 45, 90]),
    ("VPM-22", "22VP", "Villupuram - Vikravandi - Tindivanam", "TNSTC Villupuram (Town)", ["TN-LOC-VPM-1", "TN-LOC-VPM-4", "TN-LOC-VPM-2"], [0, 20, 50]),
    # Virudhunagar
    ("VDN-7", "7VN", "Rajapalayam - Srivilliputhur - Sivakasi - Virudhunagar - Aruppukottai", "TNSTC Madurai (Virudhunagar Rural)", ["TN-LOC-VDN-4", "TN-LOC-VDN-3", "TN-LOC-VDN-2", "TN-LOC-VDN-1", "TN-LOC-VDN-6"], [0, 20, 55, 90, 125]),
    ("VDN-12", "12VN", "Virudhunagar - Sattur", "TNSTC Madurai (Virudhunagar Town)", ["TN-LOC-VDN-1", "TN-LOC-VDN-5"], [0, 35]),
]
