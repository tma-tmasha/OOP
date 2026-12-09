const fs = require('fs');

// ==================== КЛАССЫ ====================

class Book {
    #id;
    #title;
    #author;
    #isbn;

    constructor(id, title, author, isbn) {
        this.#id = id;
        this.#title = title;
        this.#author = author;
        this.#isbn = isbn;
    }

    // Геттеры
    getId() { return this.#id; }
    getTitle() { return this.#title; }
    getAuthor() { return this.#author; }
    getIsbn() { return this.#isbn; }

    // Сеттеры (для редактирования)
    setTitle(title) { this.#title = title; }
    setAuthor(author) { this.#author = author; }

    // Статический метод для валидации ISBN
    static validateIsbn(isbn) {
        // Проверка, что ISBN состоит только из цифр и имеет длину 10 или 13
        return /^\d{10}(\d{3})?$/.test(isbn);
    }

    toJSON() {
        return {
            id: this.#id,
            title: this.#title,
            author: this.#author,
            isbn: this.#isbn
        };
    }
}

class User {
    #fName;
    #lName;
    #card;
    #books; // массив ISBN выданных книг

    constructor(fName, lName, card) {
        this.#fName = fName;
        this.#lName = lName;
        this.#card = card;
        this.#books = [];
    }

    getFName() { return this.#fName; }
    getLName() { return this.#lName; }
    getCard() { return this.#card; }
    getBooks() { return this.#books; }

    // Методы выдачи и возврата
    addBook(isbn) { this.#books.push(isbn); }
    returnBook(isbn) {
        const index = this.#books.indexOf(isbn);
        if (index !== -1) {
            this.#books.splice(index, 1);
            return true;
        }
        return false;
    }

    toJSON() {
        return {
            fName: this.#fName,
            lName: this.#lName,
            card: this.#card,
            books: this.#books
        };
    }
}

class Admin extends User {
    constructor(fName, lName, card) {
        super(fName, lName, card);
    }

    // Дополнительный метод админа (например, удаление книги)
    canDeleteBooks() {
        return true;
    }
}

class Library {
    #books = [];      // Массив экземпляров Book
    #users = [];      // Массив экземпляров User
    #inventory = {};  // Объект: ISBN -> количество доступных экземпляров

    constructor() {
        this.load();
    }

    load() {
        try {
            if (fs.existsSync('books.json')) {
                const data = JSON.parse(fs.readFileSync('books.json', 'utf8'));
                this.#books = (data.list || []).map(b => new Book(b.id, b.title, b.author, b.isbn));
                this.#inventory = data.inventory || {};
            }
            if (fs.existsSync('users.json')) {
                const data = JSON.parse(fs.readFileSync('users.json', 'utf8'));
                this.#users = (data.users || []).map(u => new User(u.fName, u.lName, u.card));
                // Восстанавливаем книги у пользователей
                (data.users || []).forEach((u, i) => {
                    if (u.books) u.books.forEach(isbn => this.#users[i].addBook(isbn));
                });
            }
        } catch (e) {
            console.error("Ошибка при загрузке данных:", e.message);
        }
    }

    save() {
        try {
            fs.writeFileSync('books.json', JSON.stringify({ 
                list: this.#books.map(b => b.toJSON()), 
                inventory: this.#inventory 
            }, null, 2));
            fs.writeFileSync('users.json', JSON.stringify({ 
                users: this.#users.map(u => u.toJSON()) 
            }, null, 2));
        } catch (e) {
            console.error("Ошибка при сохранении данных:", e.message);
        }
    }

    addBook(title, author, isbn, count) {
        try {
            if (!Book.validateIsbn(isbn)) {
                throw new Error("Неверный формат ISBN. Должен состоять из 10 или 13 цифр.");
            }
            if (!title || !author) throw new Error("Название и автор обязательны.");
            
            const amount = Number(count) || 1;
            if (amount <= 0) throw new Error("Количество должно быть больше нуля.");

            if (!this.#books.find(b => b.getIsbn() === isbn)) {
                this.#books.push(new Book(Date.now(), title, author, isbn));
            }

            this.#inventory[isbn] = (this.#inventory[isbn] || 0) + amount;
            this.save();
            console.log(`Успешно: Добавлено ${amount} экз. книги "${title}" (ISBN: ${isbn}).`);
        } catch (error) {
            console.error(`Ошибка добавления: ${error.message}`);
        }
    }

    addUser(fName, lName, card) {
        try {
            if (!fName || !lName || !card) throw new Error("Фамилия, имя и номер карточки обязательны.");
            if (this.#users.find(u => u.getCard() === card)) throw new Error("Пользователь с такой карточкой уже существует.");
            
            this.#users.push(new User(fName, lName, card));
            this.save();
            console.log(`Успешно: Пользователь ${fName} ${lName} добавлен.`);
        } catch (error) {
            console.error(`Ошибка добавления пользователя: ${error.message}`);
        }
    }

    issueBook(isbn, card) {
        try {
            const user = this.#users.find(u => u.getCard() === card);
            if (!user) throw new Error("Пользователь не найден.");
            if (!this.#inventory[isbn] || this.#inventory[isbn] <= 0) {
                throw new Error("Книга отсутствует на складе (нет доступных экземпляров).");
            }

            user.addBook(isbn);
            this.#inventory[isbn]--;
            this.save();
            console.log(`Успешно: Книга (ISBN: ${isbn}) выдана пользователю ${user.getFName()} ${user.getLName()}.`);
        } catch (error) {
            console.error(`Ошибка выдачи: ${error.message}`);
        }
    }

    listBooks() {
        console.log("\n--- Список книг ---");
        if (this.#books.length === 0) {
            console.log("Библиотека пуста.");
            return;
        }
        
        // Для каждой уникальной книги считаем общее количество и количество на руках
        this.#books.forEach(book => {
            const isbn = book.getIsbn();
            const available = this.#inventory[isbn] || 0;
            
            // Считаем, сколько на руках
            let onHands = 0;
            this.#users.forEach(u => {
                onHands += u.getBooks().filter(b => b === isbn).length;
            });
            
            console.log(`[${book.getId()}] "${book.getTitle()}" - ${book.getAuthor()}`);
            console.log(`   ISBN: ${isbn} | Доступно: ${available} | На руках: ${onHands} | Всего: ${available + onHands}`);
        });
        console.log("--------------------\n");
    }

    listUsers() {
        console.log("\n--- Список пользователей ---");
        if (this.#users.length === 0) {
            console.log("Нет зарегистрированных пользователей.");
            return;
        }
        this.#users.forEach(u => {
            console.log(`Карта: ${u.getCard()} | ${u.getFName()} ${u.getLName()} | Книг на руках: ${u.getBooks().length}`);
        });
        console.log("----------------------------\n");
    }
}

// ==================== КОНСОЛЬНЫЙ ИНТЕРФЕЙС ====================

const lib = new Library();
const args = process.argv.slice(2);
const command = args[0];

if (!command) {
    console.log("Доступные команды:");
    console.log("  add <title> <author> <isbn> <count> - добавить книгу");
    console.log("  adduser <fName> <lName> <card>      - добавить пользователя");
    console.log("  issue <isbn> <card>                 - выдать книгу");
    console.log("  list                                - показать все книги");
    console.log("  users                               - показать всех пользователей");
    process.exit(0);
}

try {
    switch (command) {
        case 'add':
            // Пример: node lb.js add "Война и мир" Толстой 1234567890 2
            if (args.length < 5) throw new Error("Недостаточно аргументов для add. Формат: add <title> <author> <isbn> <count>");
            lib.addBook(args[1], args[2], args[3], args[4]);
            break;
        case 'adduser':
            if (args.length < 4) throw new Error("Недостаточно аргументов для adduser. Формат: adduser <fName> <lName> <card>");
            lib.addUser(args[1], args[2], args[3]);
            break;
        case 'issue':
            if (args.length < 3) throw new Error("Недостаточно аргументов для issue. Формат: issue <isbn> <card>");
            lib.issueBook(args[1], args[2]);
            break;
        case 'list':
            lib.listBooks();
            break;
        case 'users':
            lib.listUsers();
            break;
        default:
            console.log(`Неизвестная команда: ${command}`);
            console.log("Введите 'node lb.js' без аргументов, чтобы увидеть список команд.");
    }
} catch (error) {
    console.error(`Ошибка выполнения: ${error.message}`);
}