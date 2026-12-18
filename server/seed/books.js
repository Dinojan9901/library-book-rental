const books = [
  {
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    description:
      'Elizabeth Bennet and the proud Mr Darcy misjudge each other in this classic novel about manners, marriage and first impressions.',
    category: 'Fiction',
    formats: [
      { format: 'Hardcover', copies: 1 },
      { format: 'Paperback', copies: 4 },
      { format: 'E-Book', copies: 2 },
    ],
  },
  {
    title: '1984',
    author: 'George Orwell',
    description:
      'A dystopian novel about Winston Smith, who lives under a government that watches every move and rewrites the past.',
    category: 'Fiction',
    formats: [
      { format: 'Paperback', copies: 3 },
      { format: 'E-Book', copies: 2 },
    ],
  },
  {
    title: 'To Kill a Mockingbird',
    author: 'Harper Lee',
    description:
      'Scout Finch grows up in a small Alabama town while her father, a lawyer, defends a Black man accused of a crime he did not commit.',
    category: 'Fiction',
    formats: [
      { format: 'Hardcover', copies: 2 },
      { format: 'Paperback', copies: 2 },
    ],
  },
  {
    title: 'The Great Gatsby',
    author: 'F. Scott Fitzgerald',
    description:
      'Nick Carraway watches his mysterious neighbour Jay Gatsby chase wealth and a lost love in 1920s New York.',
    category: 'Fiction',
    formats: [
      { format: 'Paperback', copies: 0 },
      { format: 'E-Book', copies: 1 },
    ],
  },
  {
    title: 'Things Fall Apart',
    author: 'Chinua Achebe',
    description:
      'Okonkwo, a proud Igbo leader, sees his village and way of life change with the arrival of colonial rule and missionaries.',
    category: 'Fiction',
    formats: [{ format: 'Paperback', copies: 2 }],
  },
  {
    title: 'The Alchemist',
    author: 'Paulo Coelho',
    description:
      'Santiago, a young shepherd, travels from Spain to Egypt in search of treasure and learns to follow his dreams.',
    category: 'Fiction',
    formats: [
      { format: 'Paperback', copies: 5 },
      { format: 'E-Book', copies: 3 },
    ],
  },
  {
    title: 'Frankenstein',
    author: 'Mary Shelley',
    description:
      'Victor Frankenstein brings a creature to life and then abandons it, with tragic results for them both.',
    category: 'Fiction',
    formats: [
      { format: 'Hardcover', copies: 0 },
      { format: 'Paperback', copies: 0 },
    ],
  },
  {
    title: 'Long Walk to Freedom',
    author: 'Nelson Mandela',
    description:
      "Nelson Mandela's autobiography, from his childhood and 27 years in prison to becoming South Africa's first democratically elected president.",
    category: 'Non-Fiction',
    formats: [
      { format: 'Hardcover', copies: 1 },
      { format: 'Paperback', copies: 2 },
    ],
  },
  {
    title: 'Steve Jobs',
    author: 'Walter Isaacson',
    description: "The authorised biography of Apple's co-founder, based on more than forty interviews with Jobs himself.",
    category: 'Non-Fiction',
    formats: [
      { format: 'Hardcover', copies: 2 },
      { format: 'E-Book', copies: 2 },
    ],
  },
  {
    title: 'Wings of Fire',
    author: 'A. P. J. Abdul Kalam',
    description:
      "The autobiography of India's missile scientist and former President, from a boat owner's son in Rameswaram to leading national space and defence programmes.",
    category: 'Non-Fiction',
    formats: [
      { format: 'Paperback', copies: 3 },
      { format: 'E-Book', copies: 2 },
    ],
  },
  {
    title: 'The Diary of a Young Girl',
    author: 'Anne Frank',
    description:
      'The diary Anne Frank kept while hiding with her family from the Nazis in Amsterdam during the Second World War.',
    category: 'Non-Fiction',
    formats: [
      { format: 'Paperback', copies: 2 },
      { format: 'E-Book', copies: 0 },
    ],
  },
  {
    title: 'Atomic Habits',
    author: 'James Clear',
    description:
      'A practical self-help guide to building good habits and breaking bad ones through small changes that add up over time.',
    category: 'Non-Fiction',
    formats: [
      { format: 'Hardcover', copies: 1 },
      { format: 'Paperback', copies: 4 },
      { format: 'E-Book', copies: 3 },
    ],
  },
  {
    title: 'The 7 Habits of Highly Effective People',
    author: 'Stephen R. Covey',
    description: 'A self-help classic that sets out seven principles for personal and professional effectiveness.',
    category: 'Non-Fiction',
    formats: [{ format: 'Paperback', copies: 2 }],
  },
  {
    title: 'How to Win Friends and Influence People',
    author: 'Dale Carnegie',
    description:
      'Long-lasting self-help advice on getting along with people, making a good impression and persuading others without arguments.',
    category: 'Non-Fiction',
    formats: [
      { format: 'Paperback', copies: 0 },
      { format: 'E-Book', copies: 2 },
    ],
  },
  {
    title: 'Sapiens: A Brief History of Humankind',
    author: 'Yuval Noah Harari',
    description:
      'A short history of our species, from the first humans in Africa to the scientific and economic revolutions of today.',
    category: 'Non-Fiction',
    formats: [
      { format: 'Hardcover', copies: 1 },
      { format: 'Paperback', copies: 2 },
    ],
  },
  {
    title: 'Introduction to Algorithms',
    author: 'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein',
    description: 'A widely used university textbook on the design and analysis of algorithms and data structures.',
    category: 'Academic',
    formats: [
      { format: 'Hardcover', copies: 3 },
      { format: 'E-Book', copies: 1 },
    ],
  },
  {
    title: 'Operating System Concepts',
    author: 'Abraham Silberschatz, Peter B. Galvin, Greg Gagne',
    description: 'A classic textbook on how operating systems manage processes, memory, storage and security.',
    category: 'Academic',
    formats: [{ format: 'Hardcover', copies: 2 }],
  },
  {
    title: 'Computer Networking: A Top-Down Approach',
    author: 'James F. Kurose, Keith W. Ross',
    description:
      'Explains how the internet works, starting from applications and moving down through the transport, network and link layers.',
    category: 'Academic',
    formats: [
      { format: 'Hardcover', copies: 1 },
      { format: 'E-Book', copies: 2 },
    ],
  },
  {
    title: 'Database System Concepts',
    author: 'Abraham Silberschatz, Henry F. Korth, S. Sudarshan',
    description: 'Covers relational databases, SQL, data modelling, indexing, transactions and query processing.',
    category: 'Academic',
    formats: [
      { format: 'Hardcover', copies: 2 },
      { format: 'Paperback', copies: 1 },
    ],
  },
  {
    title: 'Calculus: Early Transcendentals',
    author: 'James Stewart',
    description:
      'A standard first-year university calculus textbook covering limits, derivatives, integrals and series.',
    category: 'Academic',
    formats: [
      { format: 'Hardcover', copies: 0 },
      { format: 'E-Book', copies: 1 },
    ],
  },
  {
    title: 'Maus',
    author: 'Art Spiegelman',
    description:
      "A graphic novel telling the author's father's story as a Polish Jew who survived the Holocaust, drawn with Jews as mice and Nazis as cats.",
    category: 'Comics',
    formats: [
      { format: 'Hardcover', copies: 1 },
      { format: 'Paperback', copies: 2 },
    ],
  },
  {
    title: 'Watchmen',
    author: 'Alan Moore, Dave Gibbons',
    description:
      'A graphic novel about retired costumed heroes investigating the murder of one of their own during the Cold War.',
    category: 'Comics',
    formats: [
      { format: 'Paperback', copies: 1 },
      { format: 'E-Book', copies: 1 },
    ],
  },
  {
    title: 'Persepolis',
    author: 'Marjane Satrapi',
    description: "A graphic memoir of the author's childhood in Iran during and after the 1979 Islamic Revolution.",
    category: 'Comics',
    formats: [{ format: 'Paperback', copies: 2 }],
  },
  {
    title: 'Asterix the Gaul',
    author: 'René Goscinny, Albert Uderzo',
    description:
      'The first Asterix adventure: one small village of Gauls holds out against the Roman Empire, thanks to a magic potion.',
    category: 'Comics',
    formats: [{ format: 'Paperback', copies: 3 }],
  },
  {
    title: 'Tintin in Tibet',
    author: 'Hergé',
    description: 'Tintin travels to the Himalayas to find his friend Chang, who survived a plane crash in the mountains.',
    category: 'Comics',
    formats: [
      { format: 'Hardcover', copies: 2 },
      { format: 'Paperback', copies: 0 },
    ],
  },
  {
    title: 'Calvin and Hobbes',
    author: 'Bill Watterson',
    description:
      'The first collection of the comic strip about a six-year-old boy and his stuffed tiger, who comes alive in his imagination.',
    category: 'Comics',
    formats: [{ format: 'Paperback', copies: 0 }],
  },
];

function coverFileFor(book) {
  const slug = book.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug}.png`;
}

module.exports = { books, coverFileFor };
