import type { FuzzyMatchHint } from './types.ts';

export interface KiranaItemEntry {
  name: string;
  aliases: string[];
  defaultUnit: string;
  category: string;
}

export const KIRANA_CATALOG: KiranaItemEntry[] = [
  // Flours, Grains & Pulses
  { name: 'Atta', aliases: ['atta', 'aata', 'aatta', 'wheat flour', 'gehu atta', 'ಗೋಧಿ ಹಿಟ್ಟು', 'godhi hittu', 'kanik'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Maida', aliases: ['maida', 'maida flour', 'all purpose flour', 'refined flour', 'meda', 'myida', 'ಮೈದಾ', 'ಮೈದಾ ಹಿಟ್ಟು', 'मैदा'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Rice', aliases: ['rice', 'chawal', 'chaval', 'akki', 'ಅಕ್ಕಿ', 'tandul', 'arisi'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Bullet Rice', aliases: ['bullet rice', 'bullet akki', 'bullet chawal', 'ಬುಲೆಟ್ ಅಕ್ಕಿ'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Sona Masoori Rice', aliases: ['sona masoori', 'sona masoori rice', 'sona masuri', 'sona masoori akki'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Basmati Rice', aliases: ['basmati', 'basmati rice', 'basmati chawal'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Kolam Rice', aliases: ['kolam', 'kolam rice'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Besan', aliases: ['besan', 'gram flour', 'kadale hittu', 'ಕಡಲೆ ಹಿಟ್ಟು', 'बेसन'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Suji', aliases: ['suji', 'sooji', 'rava', 'rawa', 'ರವೆ', 'ರವ'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Idli Rava', aliases: ['idli rava', 'idly rava', 'ಇಡ್ಲಿ ರವೆ'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Poha', aliases: ['poha', 'avalakki', 'ಅವಲಕ್ಕಿ', 'pohe', 'chivda'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Ragi', aliases: ['ragi', 'ragi hittu', 'ragi flour', 'ರಾಗಿ', 'ರಾಗಿ ಹಿಟ್ಟು', 'nachni'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Jowar', aliases: ['jowar', 'jowar flour', 'jola', 'ಜೋಳ', 'ಜೋಳದ ಹಿಟ್ಟು'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Bajra', aliases: ['bajra', 'sajje', 'pearl millet', 'ಸಜ್ಜೆ'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Cornflour', aliases: ['cornflour', 'corn flour', 'corn starch', 'ಕಾರ್ನ್ ಫ್ಲೋರ್'], defaultUnit: 'packet', category: 'Grains & Flours' },
  { name: 'Sabudana', aliases: ['sabudana', 'sago', 'sabbakki', 'ಸಬ್ಬಕ್ಕಿ'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Dalia', aliases: ['dalia', 'broken wheat', 'laukia', 'godhi nuchhu'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Dal', aliases: ['dal', 'daal', 'bele', 'ಬೇಳೆ', 'varan', 'paruppu'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Toor Dal', aliases: ['toor dal', 'arhar dal', 'togari bele', 'ತೊಗರಿ ಬೇಳೆ', 'toor'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Moong Dal', aliases: ['moong dal', 'mung dal', 'hesaru bele', 'ಹೆಸರು ಬೇಳೆ'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Green Moong', aliases: ['green moong', 'sabut moong', 'hesaru kaalu', 'ಹೆಸರು ಕಾಳು'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Chana Dal', aliases: ['chana dal', 'kadale bele', 'ಕಡಲೆ ಬೇಳೆ'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Urad Dal', aliases: ['urad dal', 'uddina bele', 'ಉದ್ದಿನ ಬೇಳೆ'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Masoor Dal', aliases: ['masoor dal', 'masur dal', 'ಕೆಂಪು ಬೇಳೆ'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Fried Gram', aliases: ['fried gram', 'putani', 'hurigadale', 'dalia chana', 'ಹುರಿಗಡಲೆ'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Rajma', aliases: ['rajma', 'kidney beans', 'ರಾಜ್ಮಾ'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Kabuli Chana', aliases: ['kabuli chana', 'chole', 'white chana', 'ಕಾಬೂಲಿ ಕಡಲೆ'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Kala Chana', aliases: ['kala chana', 'black chana', 'kadale kaalu', 'ಕಡಲೆ ಕಾಳು'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Peanuts', aliases: ['peanuts', 'moongfali', 'shengdana', 'kadalekai', 'ಕಡಲೆಕಾಯಿ'], defaultUnit: 'kg', category: 'Grains & Flours' },
  { name: 'Puffed Rice', aliases: ['murmura', 'puffed rice', 'mandakki', 'kadlepuri', 'ಮಂಡಕ್ಕಿ'], defaultUnit: 'packet', category: 'Grains & Flours' },

  // Sugar, Salt, Oils & Condiments
  { name: 'Sugar', aliases: ['sugar', 'chini', 'cheeni', 'shakkar', 'sakkare', 'sakare', 'ಸಕ್ಕರೆ', 'sakhar'], defaultUnit: 'kg', category: 'Oils & Staples' },
  { name: 'Jaggery', aliases: ['jaggery', 'gud', 'gur', 'bella', 'ಬೆಲ್ಲ', 'gul'], defaultUnit: 'kg', category: 'Oils & Staples' },
  { name: 'Salt', aliases: ['salt', 'namak', 'uppu', 'ಉಪ್ಪು', 'mith', 'meeth'], defaultUnit: 'packet', category: 'Oils & Staples' },
  { name: 'Rock Salt', aliases: ['rock salt', 'sendha namak', 'kallu uppu', 'ಕಲ್ಲು ಉಪ್ಪು'], defaultUnit: 'packet', category: 'Oils & Staples' },
  { name: 'Oil', aliases: ['oil', 'tel', 'tail', 'enne', 'cooking oil', 'refined oil', 'ಎಣ್ಣೆ', 'yenney'], defaultUnit: 'litre', category: 'Oils & Staples' },
  { name: 'Sunflower Oil', aliases: ['sunflower oil', 'ಸನ್ ಫ್ಲವರ್ ಎಣ್ಣೆ'], defaultUnit: 'litre', category: 'Oils & Staples' },
  { name: 'Mustard Oil', aliases: ['mustard oil', 'sarson tel', 'sasuve enne', 'ಸಾಸಿವೆ ಎಣ್ಣೆ'], defaultUnit: 'litre', category: 'Oils & Staples' },
  { name: 'Groundnut Oil', aliases: ['groundnut oil', 'kadalekai enne', 'shengdana tel', 'ಕಡಲೆಕಾಯಿ ಎಣ್ಣೆ'], defaultUnit: 'litre', category: 'Oils & Staples' },
  { name: 'Gingelly Oil', aliases: ['til oil', 'sesame oil', 'ellu enne', 'ಎಳ್ಳೆಣ್ಣೆ'], defaultUnit: 'litre', category: 'Oils & Staples' },
  { name: 'Vanaspati', aliases: ['dalda', 'vanaspati', 'ಡಾಲ್ಡಾ'], defaultUnit: 'packet', category: 'Oils & Staples' },
  { name: 'Tamarind', aliases: ['tamarind', 'imli', 'hunase', 'ಹುಣಸೆಹಣ್ಣು'], defaultUnit: 'kg', category: 'Oils & Staples' },
  { name: 'Ketchup', aliases: ['ketchup', 'tomato ketchup', 'tomato sauce', 'ಕಿಚಪ್'], defaultUnit: 'packet', category: 'Oils & Staples' },
  { name: 'Jam', aliases: ['jam', 'ಜಾಮ್'], defaultUnit: 'packet', category: 'Oils & Staples' },
  { name: 'Honey', aliases: ['honey', 'shahad', 'jenu tuppa', 'ಜೇನುತುಪ್ಪ'], defaultUnit: 'packet', category: 'Oils & Staples' },
  { name: 'Pickle', aliases: ['pickle', 'achar', 'uppinakayi', 'ಉಪ್ಪಿನಕಾಯಿ'], defaultUnit: 'packet', category: 'Oils & Staples' },
  { name: 'Vinegar', aliases: ['vinegar', 'sirka', 'ವಿನೆಗರ್'], defaultUnit: 'packet', category: 'Oils & Staples' },
  { name: 'Soy Sauce', aliases: ['soy sauce', 'soya sauce'], defaultUnit: 'packet', category: 'Oils & Staples' },

  // Spices & Masala
  { name: 'Chilli Powder', aliases: ['chilli powder', 'mirchi powder', 'lal mirch', 'kharada pudi', 'ಖಾರದ ಪುಡಿ'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Turmeric Powder', aliases: ['turmeric', 'haldi', 'arishina', 'ಅರಿಶಿನ'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Coriander Powder', aliases: ['dhaniya powder', 'coriander powder', 'kothambari pudi', 'ಕೊತ್ತಂಬರಿ ಪುಡಿ'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Jeera', aliases: ['jeera', 'jira', 'cumin', 'jeerige', 'ಜೀರಿಗೆ'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Mustard Seeds', aliases: ['mustard', 'rai', 'sasuve', 'ಸಾಸಿವೆ'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Black Pepper', aliases: ['pepper', 'kali mirch', 'menasu', 'ಮೆಣಸು'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Cardamom', aliases: ['cardamom', 'elaichi', 'elakki', 'ಏಲಕ್ಕಿ'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Cloves', aliases: ['cloves', 'laung', 'lavanga', 'ಲವಂಗ'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Cinnamon', aliases: ['cinnamon', 'dalchini', 'chakke', 'ಚಕ್ಕೆ'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Methi', aliases: ['methi', 'fenugreek', 'menthya', 'ಮೆಂತ್ಯ'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Ajwain', aliases: ['ajwain', 'oma', 'omum', 'ಓಮ'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Saunf', aliases: ['saunf', 'fennel', 'sompu', 'ಸೋಂಪು'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Hing', aliases: ['hing', 'asafoetida', 'ingu', 'ಇಂಗು'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Garam Masala', aliases: ['garam masala', 'ಗರಂ ಮಸಾಲ'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Sambar Powder', aliases: ['sambar powder', 'sambar pudi', 'ಸಾಂಬಾರ್ ಪುಡಿ'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Rasam Powder', aliases: ['rasam powder', 'rasam pudi', 'ರಸಂ ಪುಡಿ'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Biryani Masala', aliases: ['biryani masala', 'pulav masala'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Chicken Masala', aliases: ['chicken masala', 'meat masala'], defaultUnit: 'packet', category: 'Spices & Masala' },
  { name: 'Dry Red Chilli', aliases: ['dry chilli', 'byadagi chilli', 'guntur chilli', 'ಒಣ ಮೆಣಸಿನಕಾಯಿ'], defaultUnit: 'kg', category: 'Spices & Masala' },
  { name: 'Dry Coconut', aliases: ['copra', 'khopra', 'dry coconut', 'kobbari', 'ಕೊಬ್ಬರಿ'], defaultUnit: 'kg', category: 'Spices & Masala' },
  { name: 'Baking Soda', aliases: ['baking soda', 'cooking soda', 'meetha soda', 'ಅಡುಗೆ ಸೋಡಾ'], defaultUnit: 'packet', category: 'Spices & Masala' },

  // Dry Fruits & Nuts
  { name: 'Cashew', aliases: ['cashew', 'kaju', 'geru beeja', 'ಗೋಡಂಬಿ'], defaultUnit: 'packet', category: 'Dry Fruits' },
  { name: 'Almonds', aliases: ['almonds', 'badam', 'badami', 'ಬಾದಾಮಿ'], defaultUnit: 'packet', category: 'Dry Fruits' },
  { name: 'Raisins', aliases: ['raisins', 'kishmish', 'drakshi', 'ಒಣದ್ರಾಕ್ಷಿ'], defaultUnit: 'packet', category: 'Dry Fruits' },
  { name: 'Dates', aliases: ['dates', 'khajoor', 'khajura', 'ಖರ್ಜೂರ'], defaultUnit: 'packet', category: 'Dry Fruits' },

  // Biscuits, Snacks & Instant Food
  { name: 'Maggi', aliases: ['maggi', 'maggie', 'mage', 'magi', 'megi', 'maggi noodles', 'ಮ್ಯಾಗಿ'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Parle-G', aliases: ['parle-g', 'parle g', 'parleg', 'parley', 'parle', 'parle ji', 'ಪಾರ್ಲೆ ಜಿ'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Good Day', aliases: ['good day', 'goodday', 'ಗುಡ್ ಡೇ'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Marie Gold', aliases: ['marie', 'marie gold', 'mery', 'ಮ್ಯಾರಿ'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Monaco', aliases: ['monaco', 'monako'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Krackjack', aliases: ['krackjack', 'crackjack'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Hide & Seek', aliases: ['hide and seek', 'hide & seek', 'hideseek'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Oreo', aliases: ['oreo', 'orio', 'ಓರಿಯೋ'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Dark Fantasy', aliases: ['dark fantasy', 'fantasy'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Bourbon', aliases: ['bourbon', 'borbon'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: '50-50 Biscuit', aliases: ['50 50', 'fifty fifty'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Lays', aliases: ['lays', 'lays chips', 'ಲೇಸ್'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Kurkure', aliases: ['kurkure', 'kurkura', 'ಕುರ್ಕುರೆ'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Haldiram Bhujia', aliases: ['haldiram bhujia'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Dairy Milk', aliases: ['dairy milk', 'cadbury dairy milk', 'ಡೈರಿ ಮಿಲ್ಕ್'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: '5 Star', aliases: ['5 star', 'five star', 'fivestar'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'KitKat', aliases: ['kitkat', 'kit kat'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Munch', aliases: ['munch', 'manch'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Vermicelli', aliases: ['vermicelli', 'sewai', 'semiya', 'shavige', 'ಶಾವಿಗೆ'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Pasta', aliases: ['pasta', 'macaroni', 'ಪಾಸ್ತಾ'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Oats', aliases: ['oats', 'ಓಟ್ಸ್'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Cornflakes', aliases: ['cornflakes', 'corn flakes'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Papad', aliases: ['papad', 'happala', 'ಹಪ್ಪಳ'], defaultUnit: 'packet', category: 'Snacks & Instant' },
  { name: 'Soya Chunks', aliases: ['soya', 'soya chunks', 'meal maker', 'ಸೋಯಾ'], defaultUnit: 'packet', category: 'Snacks & Instant' },

  // Dairy, Bakery & Beverages
  { name: 'Milk', aliases: ['milk', 'doodh', 'dudh', 'haalu', 'halu', 'ಹಾಲು'], defaultUnit: 'litre', category: 'Dairy & Drinks' },
  { name: 'Curd', aliases: ['curd', 'dahi', 'mosaru', 'ಮೊಸರು'], defaultUnit: 'packet', category: 'Dairy & Drinks' },
  { name: 'Buttermilk', aliases: ['buttermilk', 'chaas', 'majjige', 'ಮಜ್ಜಿಗೆ'], defaultUnit: 'packet', category: 'Dairy & Drinks' },
  { name: 'Butter', aliases: ['butter', 'makhan', 'benne', 'ಬೆಣ್ಣೆ'], defaultUnit: 'packet', category: 'Dairy & Drinks' },
  { name: 'Ghee', aliases: ['ghee', 'tuppa', 'ತುಪ್ಪ'], defaultUnit: 'litre', category: 'Dairy & Drinks' },
  { name: 'Paneer', aliases: ['paneer', 'panir', 'ಪನೀರ್'], defaultUnit: 'packet', category: 'Dairy & Drinks' },
  { name: 'Cheese', aliases: ['cheese', 'ಚೀಸ್'], defaultUnit: 'packet', category: 'Dairy & Drinks' },
  { name: 'Eggs', aliases: ['eggs', 'egg', 'anda', 'ande', 'motte', 'ಮೊಟ್ಟೆ'], defaultUnit: 'dozen', category: 'Dairy & Drinks' },
  { name: 'Bread', aliases: ['bread', 'bred', 'double roti', 'ಬ್ರೆಡ್', 'pav'], defaultUnit: 'packet', category: 'Dairy & Drinks' },
  { name: 'Rusk', aliases: ['rusk', 'toast', 'tost', 'ರಸ್ಕ್'], defaultUnit: 'packet', category: 'Dairy & Drinks' },
  { name: 'Tea Powder', aliases: ['tea', 'chai', 'chai patti', 'chaha', 'chaya pudi', 'ಟೀ ಪುಡಿ', 'ಚಹಾ ಪುಡಿ'], defaultUnit: 'packet', category: 'Dairy & Drinks' },
  { name: 'Coffee', aliases: ['coffee', 'kaapi', 'ಕಾಫಿ', 'ಕಾಫಿ ಪುಡಿ'], defaultUnit: 'packet', category: 'Dairy & Drinks' },
  { name: 'Boost', aliases: ['boost', 'ಬೂಸ್ಟ್'], defaultUnit: 'packet', category: 'Dairy & Drinks' },
  { name: 'Horlicks', aliases: ['horlicks', 'ಹಾರ್ಲಿಕ್ಸ್'], defaultUnit: 'packet', category: 'Dairy & Drinks' },
  { name: 'Bournvita', aliases: ['bournvita', 'bornvita', 'ಬೋರ್ನ್ ವಿಟಾ'], defaultUnit: 'packet', category: 'Dairy & Drinks' },
  { name: 'Coca Cola', aliases: ['coca cola', 'coke', 'ಕೋಕ್'], defaultUnit: 'peti', category: 'Dairy & Drinks' },
  { name: 'Pepsi', aliases: ['pepsi', 'ಪೆಪ್ಸಿ'], defaultUnit: 'peti', category: 'Dairy & Drinks' },
  { name: 'Sprite', aliases: ['sprite', 'ಸ್ಪ್ರೈಟ್'], defaultUnit: 'peti', category: 'Dairy & Drinks' },
  { name: 'Frooti', aliases: ['frooti', 'fruti', 'ಫ್ರೂಟಿ'], defaultUnit: 'peti', category: 'Dairy & Drinks' },
  { name: 'Maaza', aliases: ['maaza', 'maza', 'ಮಾಜಾ'], defaultUnit: 'peti', category: 'Dairy & Drinks' },
  { name: 'Water Bottle', aliases: ['water bottle', 'pani bottle', 'ನೀರಿನ ಬಾಟಲ್'], defaultUnit: 'peti', category: 'Dairy & Drinks' },

  // Vegetables (common counter items)
  { name: 'Onion', aliases: ['onion', 'pyaz', 'kanda', 'eerulli', 'ಈರುಳ್ಳಿ'], defaultUnit: 'kg', category: 'Fresh Counter' },
  { name: 'Potato', aliases: ['potato', 'aloo', 'batata', 'aalugadde', 'ಆಲೂಗಡ್ಡೆ'], defaultUnit: 'kg', category: 'Fresh Counter' },
  { name: 'Tomato', aliases: ['tomato', 'tamatar', 'ಟೊಮ್ಯಾಟೊ'], defaultUnit: 'kg', category: 'Fresh Counter' },
  { name: 'Garlic', aliases: ['garlic', 'lahsun', 'bellulli', 'ಬೆಳ್ಳುಳ್ಳಿ'], defaultUnit: 'kg', category: 'Fresh Counter' },
  { name: 'Ginger', aliases: ['ginger', 'adrak', 'shunti', 'ಶುಂಠಿ'], defaultUnit: 'kg', category: 'Fresh Counter' },

  // Home Care, Soap & Personal Care
  { name: 'Surf Excel', aliases: ['surf excel', 'surf', 'serf', 'surf exel', 'ಸರ್ಫ್ ಎಕ್ಸೆಲ್'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Vim Bar', aliases: ['vim', 'vim bar', 'vim liquid', 'ವಿಮ್', 'bartan soap'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Rin', aliases: ['rin', 'rin bar', 'rin soap', 'ರಿನ್'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Tide', aliases: ['tide', 'tied', 'ಟೈಡ್'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Wheel', aliases: ['wheel', 'wheel powder', 'wheel soap'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Ariel', aliases: ['ariel', 'aerial'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Comfort', aliases: ['comfort', 'fabric conditioner'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Lifebuoy', aliases: ['lifebuoy', 'lifeboy', 'ಲೈಫ್ ಬಾಯ್'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Lux', aliases: ['lux', 'lux soap', 'ಲಕ್ಸ್'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Santoor', aliases: ['santoor', 'santor', 'ಸಂತೂರ್'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Dettol', aliases: ['dettol', 'detol', 'ಡೆಟಾಲ್'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Dove', aliases: ['dove', 'dove soap', 'ಡವ್'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Pears', aliases: ['pears', 'piers'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Mysore Sandal', aliases: ['mysore sandal', 'sandal soap', 'ಮೈಸೂರು ಸ್ಯಾಂಡಲ್'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Colgate', aliases: ['colgate', 'ಕೋಲ್ಗೇಟ್'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Pepsodent', aliases: ['pepsodent', 'pepsodant'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Close Up', aliases: ['closeup', 'close up'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Clinic Plus', aliases: ['clinic plus'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Head & Shoulders', aliases: ['head and shoulders', 'head & shoulders'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Sunsilk', aliases: ['sunsilk', 'sun silk'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Parachute Coconut Oil', aliases: ['parachute', 'coconut oil', 'kobbari enne', 'nariyal tel', 'ಕೊಬ್ಬರಿ ಎಣ್ಣೆ'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Harpic', aliases: ['harpic', 'harpik', 'ಹಾರ್ಪಿಕ್'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Lizol', aliases: ['lizol', 'lyzol'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Good Knight', aliases: ['good knight', 'goodnight', 'ಗುಡ್ ನೈಟ್'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Whisper', aliases: ['whisper'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Pampers', aliases: ['pampers'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Eno', aliases: ['eno', 'eeno', 'ಇನೋ'], defaultUnit: 'packet', category: 'Cleaning & Care' },
  { name: 'Vicks', aliases: ['vicks', 'vaporub'], defaultUnit: 'packet', category: 'Cleaning & Care' },

  // Pooja & Utility
  { name: 'Agarbatti', aliases: ['agarbatti', 'agarbathi', 'incense', 'oodabathi', 'ಊದಬತ್ತಿ'], defaultUnit: 'packet', category: 'Pooja & Utility' },
  { name: 'Matchbox', aliases: ['matchbox', 'match box', 'machis', 'benki kaddi', 'ಬೆಂಕಿ ಕಡ್ಡಿ'], defaultUnit: 'packet', category: 'Pooja & Utility' },
  { name: 'Camphor', aliases: ['camphor', 'kapoor', 'karpura', 'ಕರ್ಪೂರ'], defaultUnit: 'packet', category: 'Pooja & Utility' },
  { name: 'Candle', aliases: ['candle', 'mombatti', 'ಮೇಣದ ಬತ್ತಿ'], defaultUnit: 'packet', category: 'Pooja & Utility' },
  { name: 'Battery', aliases: ['battery', 'cell', 'ಬ್ಯಾಟರಿ'], defaultUnit: 'packet', category: 'Pooja & Utility' },
];

export const KIRANA_CATEGORIES: string[] = Array.from(
  new Set(KIRANA_CATALOG.map((item) => item.category))
);

function normalizeText(str: string): string {
  return str
    .toLowerCase()
    .replace(/['’"`.,!?/\\()[\]{}:;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

const STOP_WORDS = new Set([
  'khatam', 'khali', 'ho', 'gaya', 'gayi', 'gaye', 'hai', 'hain', 'nahi', 'bhi',
  'aur', 'mathe', 'matte', 'ಮತ್ತೆ', 'ಹಾಗೂ', 'ಖಾಲಿ', 'ಆಗಿದೆ', 'ಆಯ್ತು', 'ಇಲ್ಲ', 'customer',
  'ne', 'maanga', 'manga', 'kelidru', 'kelidaru', 'beku', 'bekagide', 'illa', 'agide',
  'aagide', 'aytu', 'aaytu', 'mugitu', 'mugidide', 'mugi', 'chahiye', 'mangao',
  'asked', 'for', 'out', 'of', 'stock', 'low', 'running', 'the', 'a', 'an', 'some',
  'any', 'my', 'our', 'your', 'in', 'shop', 'store', 'need', 'want', 'give', 'get',
  'bring', 'check', 'mark', 'put', 'only', 'just', 'also', 'too', 'even', 'still',
  'over', 'finished', 'empty', 'is', 'are', 'was', 'has', 'have', 'no', 'more',
  'hata', 'do', 'karo', 'clear', 'sab', 'bhej', 'haan', 'yes', 'aaj', 'kya',
  'hua', 'theek', 'kg', 'kilo', 'kgs', 'gram', 'grams', 'gm', 'g', 'ml',
  'packet', 'packets', 'pkt', 'pkts', 'bori', 'sack', 'dozen', 'peti', 'box',
  'litre', 'liter', 'litres', 'liters', 'ಕೆಜಿ', 'ಪ್ಯಾಕೆಟ್', 'ಚೀಲ', 'ek', 'teen',
  'char', 'paanch', 'half', 'one', 'two', 'three', 'four', 'five', 'six', 'seven',
  'eight', 'nine', 'ten', 'wala', 'wali', 'woh', 'wo', 'ye', 'yeh', 'adu', 'idu',
  'ಅದು', 'ಇದು', 'list', 'summary', 'please', 'pls', 'set', 'add', 'remove', 'delete',
  'and', 'with', 'then', 'both', 'mera', 'hamara', 'namma', 'sir', 'bhai', 'anna', 'akka',
]);

function splitClauses(transcript: string): string[] {
  return transcript
    .split(/[,;\n&]+|\b(?:and|aur|mathe|matte)\b|ಮತ್ತೆ|ಹಾಗೂ/gi)
    .map((part) => normalizeText(part))
    .filter(Boolean);
}

function isFillerOrQtyToken(token: string): boolean {
  return (
    !token ||
    token.length < 2 ||
    STOP_WORDS.has(token) ||
    /^\d+(?:\.\d+)?$/.test(token)
  );
}

function matchCatalogCandidate(phrase: string): { canonicalName: string; matchedAlias: string; score: number } | null {
  let best: { canonicalName: string; matchedAlias: string; score: number } | null = null;
  for (const entry of KIRANA_CATALOG) {
    const candidates = [entry.name.toLowerCase(), ...entry.aliases.map((a) => a.toLowerCase())];
    for (const alias of candidates) {
      let score = 0;
      if (phrase === alias) {
        score = 1.0;
      } else if (alias.length >= 4 && phrase.length >= 4) {
        if (alias.includes(phrase) || phrase.includes(alias)) {
          const minLen = Math.min(alias.length, phrase.length);
          const maxLen = Math.max(alias.length, phrase.length);
          score = minLen / maxLen;
        } else {
          const dist = levenshtein(phrase, alias);
          const maxLen = Math.max(phrase.length, alias.length);
          const sim = 1 - dist / maxLen;
          if (sim >= 0.65 && dist <= 2) {
            score = sim;
          }
        }
      } else if (alias.length >= 3 && phrase.length >= 3) {
        const dist = levenshtein(phrase, alias);
        if (dist <= 1) {
          score = 1 - dist / Math.max(phrase.length, alias.length);
        }
      }
      if (score >= 0.65 && (!best || score > best.score)) {
        best = {
          canonicalName: entry.name,
          matchedAlias: alias,
          score: Number(score.toFixed(2)),
        };
      }
    }
  }
  return best;
}

export function findFuzzyMatches(transcript: string, maxResults = 6): FuzzyMatchHint[] {
  const clauses = splitClauses(transcript);
  if (clauses.length === 0) return [];

  const bestByItem = new Map<string, FuzzyMatchHint>();

  for (const clause of clauses) {
    const words = clause.split(' ').filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      if (isFillerOrQtyToken(words[i])) continue;

      const hasPrecedingModifier = i > 0 && !isFillerOrQtyToken(words[i - 1]);

      // Try 2-word and 3-word phrases first so specific multi-word varieties like "Bullet Rice"
      // or "Sona Masoori Rice" win over generic "Rice".
      let matchedMultiWord = false;
      for (const span of [3, 2]) {
        if (i + span - 1 >= words.length) continue;
        const slice = words.slice(i, i + span);
        if (slice.some((w) => isFillerOrQtyToken(w))) continue;
        const phrase = slice.join(' ');
        const hit = matchCatalogCandidate(phrase);
        if (hit && (!hasPrecedingModifier || hit.score === 1)) {
          // If preceded by another non-stopword modifier (e.g. "sunpure sunflower oil"),
          // only keep an exact 3-word match, not a 2-word generic match.
          if (hasPrecedingModifier && span === 2) {
            continue;
          }
          const prev = bestByItem.get(hit.canonicalName);
          if (!prev || hit.score > prev.score) {
            bestByItem.set(hit.canonicalName, {
              canonicalName: hit.canonicalName,
              matchedAlias: hit.matchedAlias,
              token: phrase,
              score: hit.score,
            });
          }
          matchedMultiWord = true;
          i += span - 1;
          break;
        }
      }

      if (matchedMultiWord) continue;

      // Single-word match: skip if immediately preceded by a modifier word in the same clause
      // (e.g. "bullet rice", "nandi maida", "strawberry chocolate") so we don't tell the
      // model to drop the brand/variety.
      if (hasPrecedingModifier) continue;

      const hit = matchCatalogCandidate(words[i]);
      if (hit) {
        const prev = bestByItem.get(hit.canonicalName);
        if (!prev || hit.score > prev.score) {
          bestByItem.set(hit.canonicalName, {
            canonicalName: hit.canonicalName,
            matchedAlias: hit.matchedAlias,
            token: words[i],
            score: hit.score,
          });
        }
      }
    }
  }

  return Array.from(bestByItem.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults);
}

const GENERIC_QUALIFIABLE_ITEMS: Array<{ canonical: string; nouns: string[]; outputNoun: string }> = [
  { canonical: 'Rice', nouns: ['rice', 'akki', 'chawal', 'chaval', 'tandul', 'arisi', 'ಅಕ್ಕಿ'], outputNoun: 'Rice' },
  { canonical: 'Maida', nouns: ['maida', 'meda', 'myida', 'ಮೈದಾ', 'मैदा'], outputNoun: 'Maida' },
  { canonical: 'Atta', nouns: ['atta', 'aata', 'aatta', 'ಗೋಧಿ ಹಿಟ್ಟು'], outputNoun: 'Atta' },
  { canonical: 'Oil', nouns: ['oil', 'tel', 'tail', 'enne', 'ಎಣ್ಣೆ'], outputNoun: 'Oil' },
  { canonical: 'Dal', nouns: ['dal', 'daal', 'bele', 'ಬೇಳೆ'], outputNoun: 'Dal' },
  { canonical: 'Suji', nouns: ['suji', 'sooji', 'rava', 'rawa', 'ರವೆ'], outputNoun: 'Rava' },
  { canonical: 'Sugar', nouns: ['sugar', 'chini', 'cheeni', 'sakkare', 'ಸಕ್ಕರೆ'], outputNoun: 'Sugar' },
  { canonical: 'Salt', nouns: ['salt', 'namak', 'uppu', 'ಉಪ್ಪು'], outputNoun: 'Salt' },
  { canonical: 'Chocolate', nouns: ['chocolate', 'chocolates'], outputNoun: 'Chocolate' },
  { canonical: 'Chips', nouns: ['chips'], outputNoun: 'Chips' },
  { canonical: 'Ghee', nouns: ['ghee', 'tuppa', 'ತುಪ್ಪ'], outputNoun: 'Ghee' },
  { canonical: 'Milk', nouns: ['milk', 'doodh', 'dudh', 'haalu', 'ಹಾಲು'], outputNoun: 'Milk' },
  { canonical: 'Butter', nouns: ['butter', 'makhan', 'benne', 'ಬೆಣ್ಣೆ'], outputNoun: 'Butter' },
  { canonical: 'Cheese', nouns: ['cheese', 'ಚೀಸ್'], outputNoun: 'Cheese' },
  { canonical: 'Coffee', nouns: ['coffee', 'kaapi', 'ಕಾಫಿ'], outputNoun: 'Coffee' },
  { canonical: 'Tea Powder', nouns: ['tea', 'chai', 'tea powder', 'chai patti'], outputNoun: 'Tea' },
];

function titleCase(str: string): string {
  return str
    .trim()
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

/**
 * If the model collapsed a specific branded/varietal item from the transcript
 * (e.g., "bullet rice is over" -> "Rice", or "nandi maida khatam" -> "Maida"),
 * recover the exact qualified name ("Bullet Rice", "Nandi Maida") unless the
 * transcript also mentioned the staple standalone or the specific item is already returned.
 */
export function resolveSpecificItemName(
  normalizedName: string,
  transcript: string,
  otherReturnedNames: string[] = []
): string {
  if (!transcript) return normalizedName;
  const spec = GENERIC_QUALIFIABLE_ITEMS.find(
    (g) => g.canonical.toLowerCase() === normalizedName.toLowerCase()
  );
  if (!spec) return normalizedName;

  const clauses = splitClauses(transcript);
  let hasStandaloneMention = false;
  const qualifiedCandidates: string[] = [];

  for (const clause of clauses) {
    const words = clause.split(' ').filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      if (!spec.nouns.includes(words[i])) continue;

      const modifiers: string[] = [];
      for (let back = i - 1; back >= Math.max(0, i - 2); back--) {
        if (isFillerOrQtyToken(words[back])) break;
        modifiers.unshift(words[back]);
      }

      if (modifiers.length === 0) {
        hasStandaloneMention = true;
      } else {
        const combined = normalizeItemName(`${modifiers.join(' ')} ${spec.outputNoun}`);
        qualifiedCandidates.push(titleCase(combined));
      }
    }
  }

  if (qualifiedCandidates.length === 0 || hasStandaloneMention) {
    return normalizedName;
  }

  const lowerReturned = new Set(otherReturnedNames.map((n) => n.toLowerCase()));
  const fresh = qualifiedCandidates.find((c) => !lowerReturned.has(c.toLowerCase()));
  return fresh ?? qualifiedCandidates[0];
}

export function normalizeItemName(rawName: string): string {
  const clean = rawName.trim();
  if (!clean) return clean;
  const lower = normalizeText(clean);

  for (const entry of KIRANA_CATALOG) {
    if (entry.name.toLowerCase() === lower) return entry.name;
    for (const alias of entry.aliases) {
      if (alias.toLowerCase() === lower) {
        return entry.name;
      }
    }
  }

  // Only fuzzy-correct single-token inputs (e.g. "mage" -> "Maggi"), so multi-word
  // phrases like "Bullet Rice", "Nandi Maida", or "Strawberry Chocolate" keep their exact name.
  if (lower && !lower.includes(' ')) {
    const matches = findFuzzyMatches(clean, 1);
    if (matches.length > 0 && matches[0].score >= 0.85) {
      return matches[0].canonicalName;
    }
  }

  return titleCase(clean);
}

export function isVagueTranscript(transcript: string): boolean {
  const norm = normalizeText(transcript);
  if (!norm) return true;
  const vaguePatterns = [
    /\b(woh|wo|ye|yeh)\s+(wala|wali|cheez|samaan|item)\b/i,
    /\b(something|that one|this one|uska naam)\b/i,
    /(ಅದು|ಇದು|ಯಾವುದೋ|ಏನೋ)/,
  ];
  const hasVague = vaguePatterns.some((re) => re.test(norm));
  if (!hasVague) return false;
  const matches = findFuzzyMatches(transcript, 1);
  return matches.length === 0 || matches[0].score < 0.85;
}
