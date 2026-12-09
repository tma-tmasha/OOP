// lab 6.js
import fs from 'fs';
import { WBPrivateAPI, Constants } from '@rrrublev/wb-private-api';


const SEARCH_QUERY = 'чехол для iPhone'; 
const AMOUNT_PAGES = 3;                 
const DELAY_MS = 1500;                   


const wbapi = new WBPrivateAPI({ 
    destination: Constants.DESTINATIONS.MOSCOW,
    wbaasToken: "1.1000.1ab197dcbd0b40d68ea84c3661aeb8e5.MHw5NS4yNy4yOS4xNjN8TW96aWxsYS81LjAgKFdpbmRvd3MgTlQgMTAuMDsgV2luNjQ7IHg2NCkgQXBwbGVXZWJLaXQvNTM3LjM2IChLSFRNTCwgbGlrZSBHZWNrbykgQ2hyb21lLzE1NC4wLjAuMCBZYUJyb3dzZXIvMjYuMTEuMC4wIFNhZmFyaS81MzcuMzZ8MTc5NzA4NjI0NHxyZXVzYWJsZXwyfGV5Sm9ZWE5vSWpvaUluMD18MHwzfDE3OTY5NTY2NDR8MXxINTg9.MEUCIQDbhbyPNRE18g49RiW7N2xidaS3PR+LnyNGCNe5VNH42AIgLOpXqH7g424D3oG7KkBwz7N6Hxs1nyTvUZr1WNWRUwU=" 
});

async function getProducts(numPage) {
    try {
       
        const catalog = await wbapi.search(SEARCH_QUERY, AMOUNT_PAGES);
        
         if (numPage === 1) {
            const total = catalog.totalProducts || (catalog.pages * 100);
            console.log(`Всего товаров по запросу "${SEARCH_QUERY}": ${total}`);
        }

        return catalog.page(numPage) || [];
    } catch (error) {
        console.error(`[Ошибка] Не удалось получить данные со страницы ${numPage}:`, error.message);
        return []; 
    }
}

async function main() {
    console.log(`Начинаем сбор товаров: "${SEARCH_QUERY}" (страницы 1-${AMOUNT_PAGES})...`);
    
    let allProducts = [];

    
    for (let numPage = 1; numPage <= AMOUNT_PAGES; numPage++) {
        console.log(`Загружаем страницу ${numPage}...`);
        
        const pageProducts = await getProducts(numPage);
        
        if (pageProducts.length === 0) {
            console.log(`Страница ${numPage} пуста или произошла ошибка.`);
        } else {
            console.log(`Со страницы ${numPage} получено товаров: ${pageProducts.length}`);
            
            const transformed = pageProducts.map(item => {
                const priceCurrent = item.sizes?.[0]?.price?.product / 100 || item.salePriceU / 100 || 0;
                const priceBasic = item.sizes?.[0]?.price?.basic / 100 || item.priceU / 100 || 0;

                return {
                    brand: item.brand || 'Не указан',
                    name: item.name || 'Без названия',
                    reviewCount: item.feedbacks || 0,
                    supplierRating: item.reviewRating || 0,
                    productLink: `https://www.wildberries.ru/catalog/${item.id}/detail.aspx`,
                    priceCurrent: priceCurrent,
                    priceBasic: priceBasic,
                    characteristics: {
                        supplier: item.supplier || 'Не указан',
                        colors: item.colors ? item.colors.join(', ') : 'Нет данных',
                        sizes: item.sizes ? item.sizes.map(s => s.name).join(', ') : 'Нет данных',
                        rating: item.rating || 0
                    }
                };
            });
            
            allProducts = allProducts.concat(transformed);
        }
        if (numPage < AMOUNT_PAGES) {
            console.log(`Пауза ${DELAY_MS / 1000} сек...`);
            await new Promise(resolve => setTimeout(resolve, DELAY_MS));
        }
    }

    allProducts.sort((a, b) => b.priceCurrent - a.priceCurrent);

    if (allProducts.length > 0) {
        fs.writeFileSync('products.json', JSON.stringify(allProducts, null, 2), 'utf-8');
        console.log(`\nГотово! Всего сохранено товаров: ${allProducts.length}`);
        console.log('Данные записаны в файл products.json');
    } else {
        console.warn('\nНе удалось собрать данные. Проверьте токен .wbaas_token и соединение.');
    }
}


main();