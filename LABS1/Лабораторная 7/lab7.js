const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
const { Parser } = require('json2csv');
const URL = 'https://match.ru/league/premier-league-5/?id=235&season=2026';

async function scrapeTable() {
    try {
        console.log('Загрузка HTML страницы...');
        
        const { data: html } = await axios.get(URL, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });

       
        const $ = cheerio.load(html);
        const rows = [];

        $('table tr').each((index, element) => {
            const tds = $(element).find('td');
            
            
            if (tds.length < 8) return;

            const teamName = $(tds[1]).text().trim();
           if (!teamName) return;

            const rank = $(tds[0]).text().trim();
            if (isNaN(parseInt(rank))) return;

            rows.push({
                rank: parseInt(rank), // Место
                team: teamName,       // Команда
                games: parseInt($(tds[2]).text().trim()), // Игры (И)
                wins: parseInt($(tds[3]).text().trim()),  // Победы (В)
                points: parseInt($(tds[8]).text().trim()) // Очки (О)
            });
        });

        if (rows.length === 0) {
            console.log('Не удалось найти данные таблицы. Проверьте селекторы.');
            return;
        }

        console.log(`Успешно извлечено ${rows.length} строк.`);

        
        fs.writeFileSync('table.json', JSON.stringify(rows, null, 2), 'utf-8');
        console.log('Данные сохранены в table.json');

        
        const json2csvParser = new Parser({ fields: ['rank', 'team', 'games', 'wins', 'points'] });
        const csv = json2csvParser.parse(rows);
        fs.writeFileSync('table.csv', csv, 'utf-8');
        console.log('Данные сохранены в table.csv');

    } catch (error) {
        console.error('Произошла ошибка:', error.message);
    }
}

scrapeTable();