const HI = {
  Dashboard: 'डैशबोर्ड', 'Mandi prices': 'मंडी भाव', 'Best mandi': 'सबसे अच्छी मंडी', 'New listing': 'नई लिस्टिंग',
  'My listings': 'मेरी लिस्टिंग', Marketplace: 'बाज़ार', Orders: 'ऑर्डर', Alerts: 'अलर्ट', Admin: 'एडमिन',
  Farmer: 'किसान', Buyer: 'खरीदार', 'Sell': 'बेचें', 'Prices': 'भाव', 'Trade': 'व्यापार', Account: 'खाता',
  'Good morning': 'सुप्रभात', "Today's modal price": 'आज का मॉडल भाव', '7-day forecast': '7 दिन का पूर्वानुमान',
  'Hold for 3–4 days': '3–4 दिन रुकें', 'Sell today': 'आज बेचें', 'Forecast available after 7 days of live data': '7 दिन का लाइव डेटा होने पर पूर्वानुमान मिलेगा', 'No sell or hold advice yet: the forecast does not beat "price stays the same"': 'बेचने या रोकने की सलाह अभी बंद है: पूर्वानुमान "भाव वही रहेगा" से बेहतर नहीं है', 'Recommended mandi': 'सुझाई गई मंडी',
  'Net after transport': 'परिवहन के बाद शुद्ध', 'Open bids': 'खुली बोलियाँ', 'Active listings': 'सक्रिय लिस्टिंग',
  'SMS price alerts': 'SMS भाव अलर्ट', 'per quintal': 'प्रति क्विंटल', 'View all': 'सभी देखें', 'Create listing': 'लिस्टिंग बनाएं',
  'Recent activity': 'हाल की गतिविधि', Crop: 'फसल', Quantity: 'मात्रा', Grade: 'ग्रेड', 'Floor price': 'न्यूनतम भाव',
  'Accept bid': 'बोली स्वीकारें', 'Place bid': 'बोली लगाएं', Search: 'खोजें', 'Log out': 'लॉग आउट', Mandi: 'मंडी',
  'Expected rise': 'अपेक्षित बढ़त', 'Expected fall': 'अपेक्षित गिरावट', Distance: 'दूरी', Transport: 'परिवहन', Fees: 'शुल्क',
  Net: 'शुद्ध', Gross: 'सकल', 'Price trend': 'भाव का रुझान', 'Your crops': 'आपकी फसलें',
}

export function translate(lang, s) {
  return lang === 'hi' ? HI[s] || s : s
}
