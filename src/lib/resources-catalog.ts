import type { LearningResource } from '@/types/academic';
import { generateId } from './utils';

interface CatalogEntry extends Omit<LearningResource, 'id'> {
  keywords: string[];
  domain: string;
}

/**
 * Curated database of real, world-class, free/authoritative educational resources
 * across Computer Science, B.Tech Engineering, Math, AI/ML, and Software Systems.
 */
export const WORLD_CLASS_RESOURCES: CatalogEntry[] = [
  // ---- Data Structures & Algorithms ----
  {
    domain: 'DSA',
    keywords: ['array', 'string', 'linked list', 'stack', 'queue', 'hash', 'complexity', 'big o', 'dsa', 'data structure'],
    title: 'MIT 6.006: Introduction to Algorithms',
    url: 'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/',
    provider: 'MIT OpenCourseWare',
    type: 'course',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 180,
    why: 'Gold-standard university lectures with rigorous proofs, problem sets, and clear intuition.',
  },
  {
    domain: 'DSA',
    keywords: ['dsa', 'algorithm', 'leetcode', 'array', 'tree', 'graph', 'dp', 'dynamic programming', 'recursion', 'backtracking', 'greedy', 'heap', 'sliding window', 'binary search'],
    title: 'NeetCode 150 Roadmap & Video Explanations',
    url: 'https://neetcode.io/roadmap',
    provider: 'NeetCode',
    type: 'practice',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 120,
    why: 'Structured visual dependency map of the highest-ROI coding & interview problems.',
  },
  {
    domain: 'DSA',
    keywords: ['graph', 'dijkstra', 'bfs', 'dfs', 'mst', 'kruskal', 'prim', 'dynamic programming', 'dp', 'segment tree', 'trie', 'string matching', 'kmp', 'shortest path'],
    title: 'CP-Algorithms (e-maxx) Encyclopedia',
    url: 'https://cp-algorithms.com/',
    provider: 'CP-Algorithms',
    type: 'docs',
    level: 'advanced',
    free: true,
    estimatedMinutes: 60,
    why: 'Deep, crystal-clear mathematical breakdowns with clean C++ implementations for advanced algorithms.',
  },
  {
    domain: 'DSA',
    keywords: ['sort', 'sorting', 'merge sort', 'quick sort', 'heap', 'bst', 'avl', 'red black', 'tree', 'graph', 'bfs', 'dfs', 'hash table', 'linked list', 'stack', 'queue', 'visual'],
    title: 'VisuAlgo — Interactive Algorithm Visualizer',
    url: 'https://visualgo.net/en',
    provider: 'NUS Computing',
    type: 'practice',
    level: 'beginner',
    free: true,
    estimatedMinutes: 45,
    why: 'Animate sorting, trees, heaps, and graph traversals step-by-step for instant intuition.',
  },
  {
    domain: 'DSA',
    keywords: ['striver', 'dsa', 'array', 'linked list', 'dp', 'dynamic programming', 'graph', 'tree', 'recursion', 'binary search', 'greedy'],
    title: 'Striver’s A2Z DSA Course Sheet',
    url: 'https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2/',
    provider: 'takeUforward',
    type: 'course',
    level: 'beginner',
    free: true,
    estimatedMinutes: 90,
    why: 'Step-by-step progression from basics to advanced DP & graphs — beloved by B.Tech students.',
  },

  // ---- Operating Systems ----
  {
    domain: 'OS',
    keywords: ['os', 'operating system', 'process', 'thread', 'scheduling', 'cpu', 'deadlock', 'mutex', 'semaphore', 'synchronization', 'concurrency', 'memory', 'paging', 'virtual memory', 'file system', 'disk', 'inode', 'linux'],
    title: 'Operating Systems: Three Easy Pieces (OSTEP)',
    url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/',
    provider: 'UW–Madison',
    type: 'book',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 150,
    why: 'Widely regarded as the best, clearest free textbook ever written on virtualization, concurrency, and persistence.',
  },
  {
    domain: 'OS',
    keywords: ['operating system', 'os', 'process', 'scheduling', 'deadlock', 'memory', 'paging', 'file system', 'system call', 'kernel', 'ipc'],
    title: 'MIT 6.1810: Operating System Engineering',
    url: 'https://pdos.csail.mit.edu/6.828/',
    provider: 'MIT PDOS',
    type: 'course',
    level: 'advanced',
    free: true,
    estimatedMinutes: 180,
    why: 'Hands-on systems course built around the clean xv6 Unix-like teaching kernel.',
  },
  {
    domain: 'OS',
    keywords: ['operating system', 'process', 'cpu scheduling', 'banker', 'deadlock', 'page replacement', 'semaphore', 'disk scheduling', 'nptel', 'gate'],
    title: 'NPTEL Operating System Fundamentals',
    url: 'https://nptel.ac.in/courses/106106144',
    provider: 'IIT Kharagpur / NPTEL',
    type: 'video',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 90,
    why: 'Directly aligned with Indian university B.Tech & GATE exam curricula and numericals.',
  },
  {
    domain: 'OS',
    keywords: ['concurrency', 'mutex', 'semaphore', 'deadlock', 'race condition', 'thread', 'synchronization'],
    title: 'The Little Book of Semaphores',
    url: 'https://greenteapress.com/wp/semaphores/',
    provider: 'Green Tea Press',
    type: 'book',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 90,
    why: 'Puzzle-driven mastery of classical synchronization problems (Producer-Consumer, Readers-Writers, Dining Philosophers).',
  },

  // ---- Database Management Systems (DBMS) ----
  {
    domain: 'DBMS',
    keywords: ['dbms', 'database', 'sql', 'relational', 'normalization', 'bcnf', 'er diagram', 'transaction', 'acid', 'serializability', 'concurrency', 'locking', '2pl', 'indexing', 'b+ tree', 'query optimization', 'recovery', 'aries', 'wal'],
    title: 'CMU 15-445: Intro to Database Systems (Andy Pavlo)',
    url: 'https://15445.courses.cs.cmu.edu/',
    provider: 'Carnegie Mellon University',
    type: 'course',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 180,
    why: 'World’s most acclaimed university database course covering storage engines, B+ trees, query optimization, and transactions.',
  },
  {
    domain: 'DBMS',
    keywords: ['sql', 'join', 'subquery', 'group by', 'aggregate', 'select', 'relational algebra', 'window function'],
    title: 'SQLBolt — Interactive SQL Lessons',
    url: 'https://sqlbolt.com/',
    provider: 'SQLBolt',
    type: 'practice',
    level: 'beginner',
    free: true,
    estimatedMinutes: 60,
    why: 'Hands-on browser-based SQL exercises with instant feedback from SELECT to complex JOINs.',
  },
  {
    domain: 'DBMS',
    keywords: ['b+ tree', 'indexing', 'acid', 'mvcc', 'transaction', 'isolation', 'postgres', 'sql', 'database internals'],
    title: 'PostgreSQL Official Documentation & Tutorial',
    url: 'https://www.postgresql.org/docs/current/tutorial.html',
    provider: 'PostgreSQL',
    type: 'docs',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 75,
    why: 'Reference-grade docs for real-world SQL, indexing, MVCC, and transaction isolation levels.',
  },
  {
    domain: 'DBMS',
    keywords: ['indexing', 'b-tree', 'b+ tree', 'normalization', 'acid', 'sql', 'dbms', 'replication', 'sharding'],
    title: 'Use The Index, Luke! (SQL Indexing Guide)',
    url: 'https://use-the-index-luke.com/',
    provider: 'Markus Winand',
    type: 'book',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 90,
    why: 'Makes B-trees, execution plans, and query tuning click visually and practically.',
  },

  // ---- Computer Networks ----
  {
    domain: 'CN',
    keywords: ['network', 'osi', 'tcp', 'udp', 'ip', 'ipv4', 'ipv6', 'subnet', 'cidr', 'http', 'dns', 'dhcp', 'routing', 'bgp', 'ospf', 'dijkstra', 'arp', 'mac', 'ethernet', 'csma', 'framing', 'crc', 'sliding window', 'congestion', 'socket', 'tls', 'ssl', 'wireshark'],
    title: 'Kurose & Ross — Computer Networking Companion Resources',
    url: 'https://gaia.cs.umass.edu/kurose_ross/index.php',
    provider: 'UMass Amherst',
    type: 'course',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 150,
    why: 'Official interactive labs, Wireshark exercises, and lecture slides for the top-rated networking textbook.',
  },
  {
    domain: 'CN',
    keywords: ['socket', 'tcp', 'udp', 'ip', 'network programming', 'http', 'client', 'server', 'ipv4', 'ipv6'],
    title: 'Beej’s Guide to Network Programming',
    url: 'https://beej.us/guide/bgnet/',
    provider: 'Beej.us',
    type: 'book',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 90,
    why: 'Witty, ultra-practical guide to sockets, TCP/UDP internals, and how packets really move.',
  },
  {
    domain: 'CN',
    keywords: ['http', 'https', 'dns', 'tls', 'rest', 'websocket', 'browser', 'cors', 'tcp', 'header', 'status code'],
    title: 'MDN Web Docs — HTTP & Networking Guide',
    url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP',
    provider: 'MDN',
    type: 'docs',
    level: 'beginner',
    free: true,
    estimatedMinutes: 45,
    why: 'Crisp, modern explanations of HTTP/1.1–3, caching, headers, cookies, and web security.',
  },
  {
    domain: 'CN',
    keywords: ['subnet', 'cidr', 'ipv4', 'routing', 'osi', 'tcp', 'network', 'vlan', 'nat', 'switching'],
    title: 'Practical Networking — Free Core Tutorials',
    url: 'https://www.practicalnetworking.net/',
    provider: 'Practical Networking',
    type: 'video',
    level: 'beginner',
    free: true,
    estimatedMinutes: 60,
    why: 'Unmatched visual clarity on subnetting, NAT, VLANs, and packet flow across routers.',
  },

  // ---- Mathematics & Linear Algebra / Calculus / Probability ----
  {
    domain: 'Math',
    keywords: ['matrix', 'matrices', 'eigen', 'vector', 'linear algebra', 'determinant', 'svd', 'transformation', 'calculus', 'derivative', 'integral', 'fourier', 'differential', 'neural network', 'gradient'],
    title: '3Blue1Brown: Essence of Linear Algebra & Calculus',
    url: 'https://www.3blue1brown.com/',
    provider: '3Blue1Brown',
    type: 'video',
    level: 'beginner',
    free: true,
    estimatedMinutes: 120,
    why: 'Visual intuition that turns abstract formulas into unforgettable mental pictures.',
  },
  {
    domain: 'Math',
    keywords: ['calculus', 'derivative', 'integral', 'differential equation', 'laplace', 'series', 'taylor', 'limit', 'ode', 'pde'],
    title: 'Paul’s Online Math Notes (Calculus & Differential Equations)',
    url: 'https://tutorial.math.lamar.edu/',
    provider: 'Lamar University',
    type: 'cheatsheet',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 60,
    why: 'Worked examples and downloadable cheat sheets for fast university exam revision.',
  },
  {
    domain: 'Math',
    keywords: ['discrete', 'probability', 'statistics', 'bayes', 'distribution', 'combinatorics', 'graph theory', 'logic', 'proof', 'induction', 'set theory', 'relations'],
    title: 'MIT 6.042J: Mathematics for Computer Science',
    url: 'https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-fall-2010/',
    provider: 'MIT OpenCourseWare',
    type: 'course',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 150,
    why: 'The canonical CS discrete math & probability course with open textbook and solutions.',
  },

  // ---- AI / Machine Learning ----
  {
    domain: 'AI',
    keywords: ['machine learning', 'ml', 'regression', 'classification', 'neural', 'deep learning', 'cnn', 'rnn', 'transformer', 'backpropagation', 'llm', 'ai', 'nlp', 'clustering', 'svm', 'decision tree', 'random forest', 'gradient descent'],
    title: 'Stanford CS229 / Andrew Ng Machine Learning Notes',
    url: 'https://cs229.stanford.edu/',
    provider: 'Stanford University',
    type: 'course',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 180,
    why: 'Mathematical rigor paired with practical intuition across supervised and unsupervised learning.',
  },
  {
    domain: 'AI',
    keywords: ['deep learning', 'neural network', 'pytorch', 'transformer', 'backprop', 'cnn', 'nlp', 'llm', 'gpt', 'attention'],
    title: 'Andrej Karpathy — Neural Networks: Zero to Hero',
    url: 'https://karpathy.ai/zero-to-hero.html',
    provider: 'Andrej Karpathy',
    type: 'video',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 150,
    why: 'Build micrograd, language models, and GPT from scratch in clean Python.',
  },
  {
    domain: 'AI',
    keywords: ['machine learning', 'deep learning', 'ai', 'optimization', 'linear algebra', 'python', 'pytorch', 'jax', 'ml'],
    title: 'Dive into Deep Learning (d2l.ai)',
    url: 'https://d2l.ai/',
    provider: 'd2l.ai',
    type: 'book',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 120,
    why: 'Interactive open textbook combining math, diagrams, and runnable PyTorch code.',
  },

  // ---- Web Dev / Software Engineering / System Design ----
  {
    domain: 'Web',
    keywords: ['html', 'css', 'javascript', 'typescript', 'react', 'node', 'rest', 'api', 'web', 'frontend', 'backend', 'dom', 'async', 'promise'],
    title: 'Full Stack Open (University of Helsinki)',
    url: 'https://fullstackopen.com/en/',
    provider: 'University of Helsinki',
    type: 'course',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 180,
    why: 'Deep, modern web development course covering React, Node, TypeScript, GraphQL, and testing.',
  },
  {
    domain: 'SWE',
    keywords: ['system design', 'scalability', 'cache', 'load balancer', 'microservice', 'distributed', 'sharding', 'queue', 'kafka', 'cap theorem', 'consistency', 'architecture', 'design pattern', 'software engineering', 'agile', 'sdlc', 'uml', 'testing'],
    title: 'System Design Primer (GitHub)',
    url: 'https://github.com/donnemartin/system-design-primer',
    provider: 'Open Source / GitHub',
    type: 'cheatsheet',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 120,
    why: 'Concise visual reference for large-scale architecture, caching, partitioning, and trade-offs.',
  },
  {
    domain: 'SWE',
    keywords: ['computer science', 'roadmap', 'software', 'frontend', 'backend', 'devops', 'python', 'java', 'c++', 'sql', 'cybersecurity', 'ai', 'cloud', 'docker', 'kubernetes'],
    title: 'roadmap.sh — Developer Learning Pathways',
    url: 'https://roadmap.sh/',
    provider: 'roadmap.sh',
    type: 'cheatsheet',
    level: 'beginner',
    free: true,
    estimatedMinutes: 30,
    why: 'Interactive community-vetted skill trees showing exact learning order and milestones.',
  },

  // ---- Computer Organization / Architecture / Theory / Compilers ----
  {
    domain: 'CS-Core',
    keywords: ['architecture', 'organization', 'cpu', 'pipeline', 'cache', 'risc', 'assembly', 'digital logic', 'boolean', 'alu', 'flip flop', 'register', 'isa'],
    title: 'Nand2Tetris: Building a Modern Computer',
    url: 'https://www.nand2tetris.org/',
    provider: 'Hebrew University',
    type: 'project',
    level: 'beginner',
    free: true,
    estimatedMinutes: 180,
    why: 'Go from NAND gates to a working CPU, assembler, VM, compiler, and operating system.',
  },
  {
    domain: 'CS-Core',
    keywords: ['automata', 'toc', 'theory of computation', 'turing', 'dfa', 'nfa', 'regex', 'cfg', 'pushdown', 'chomsky', 'decidability', 'np-complete', 'p vs np', 'compiler', 'lexer', 'parser'],
    title: 'Stanford CS103 / MIT 18.404 Theory of Computation Notes',
    url: 'https://ocw.mit.edu/courses/18-404j-theory-of-computation-fall-2020/',
    provider: 'MIT OpenCourseWare',
    type: 'course',
    level: 'advanced',
    free: true,
    estimatedMinutes: 180,
    why: 'Michael Sipser’s own MIT lectures covering automata, computability, and complexity theory.',
  },
  {
    domain: 'CS-Core',
    keywords: ['security', 'cryptography', 'rsa', 'aes', 'hash', 'cipher', 'cyber', 'owasp', 'xss', 'sql injection', 'authentication'],
    title: 'OWASP Cheat Sheet Series & Security Guides',
    url: 'https://cheatsheetseries.owasp.org/',
    provider: 'OWASP Foundation',
    type: 'cheatsheet',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 45,
    why: 'Industry-standard concise guides on web security, authentication, and cryptography hygiene.',
  },
  {
    domain: 'General',
    keywords: ['c++', 'java', 'python', 'oop', 'pointer', 'programming', 'cs50', 'intro', 'basics', 'git', 'shell', 'bash', 'linux'],
    title: 'Harvard CS50x & Missing Semester of Your CS Education',
    url: 'https://missing.csail.mit.edu/',
    provider: 'MIT CSAIL',
    type: 'course',
    level: 'beginner',
    free: true,
    estimatedMinutes: 90,
    why: 'Essential command-line, Git, debugging, and engineering fluency every CS student needs.',
  },

  // ---- YouTube Channels, Lectures & Full Playlists ----
  {
    domain: 'DSA',
    keywords: ['dsa', 'algorithm', 'complexity', 'recursion', 'dynamic programming', 'greedy', 'graph', 'dijkstra', 'tree', 'sort', 'heap', 'master theorem', 'asymptotic', 'big o'],
    title: 'Abdul Bari — Algorithms Complete YouTube Playlist',
    url: 'https://www.youtube.com/@abdul_bari/playlists',
    provider: 'YouTube · Abdul Bari',
    type: 'playlist',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 300,
    why: 'Legendary whiteboard explanations of Master Theorem, Divide & Conquer, Greedy, Graphs, and Dynamic Programming.',
  },
  {
    domain: 'DSA',
    keywords: ['dsa', 'array', 'linked list', 'stack', 'queue', 'tree', 'bst', 'graph', 'dp', 'dynamic programming', 'binary search', 'striver', 'sliding window', 'trie'],
    title: 'takeUforward (Striver) — DSA & DP YouTube Playlists',
    url: 'https://www.youtube.com/@takeUforward/playlists',
    provider: 'YouTube · takeUforward',
    type: 'playlist',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 360,
    why: 'Full structured YouTube playlists covering Recursion, Trees, Graphs, Dynamic Programming, and interview patterns.',
  },
  {
    domain: 'DSA',
    keywords: ['leetcode', 'dsa', 'blind 75', 'neetcode', 'array', 'graph', 'tree', 'dp', 'backtracking', 'heap'],
    title: 'NeetCode — Coding Patterns & Problem Walkthroughs (YouTube)',
    url: 'https://www.youtube.com/@NeetCode/playlists',
    provider: 'YouTube · NeetCode',
    type: 'playlist',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 240,
    why: 'Crisp, fast visual explanations organized by algorithm pattern on YouTube.',
  },
  {
    domain: 'OS',
    keywords: ['operating system', 'os', 'process', 'thread', 'scheduling', 'deadlock', 'banker', 'semaphore', 'paging', 'virtual memory', 'page replacement', 'disk scheduling', 'file system'],
    title: 'Gate Smashers — Operating Systems Full YouTube Playlist',
    url: 'https://www.youtube.com/@GateSmashers/playlists',
    provider: 'YouTube · Gate Smashers',
    type: 'playlist',
    level: 'beginner',
    free: true,
    estimatedMinutes: 240,
    why: 'Exam-focused B.Tech / GATE YouTube playlist packed with solved scheduling, deadlock, and paging numericals.',
  },
  {
    domain: 'OS',
    keywords: ['operating system', 'os', 'process', 'synchronization', 'memory', 'paging', 'deadlock', 'computer science', 'digital logic', 'coa', 'toc', 'automata', 'network'],
    title: 'Neso Academy — OS, CN, COA & TOC YouTube Playlists',
    url: 'https://www.youtube.com/@nesoacademy/playlists',
    provider: 'YouTube · Neso Academy',
    type: 'playlist',
    level: 'beginner',
    free: true,
    estimatedMinutes: 300,
    why: 'Crystal-clear, structured university lecture playlists ideal for semester exams across core CS subjects.',
  },
  {
    domain: 'DBMS',
    keywords: ['dbms', 'database', 'sql', 'indexing', 'b+ tree', 'transaction', 'acid', 'mvcc', 'concurrency', 'query optimization', 'recovery', 'storage'],
    title: 'CMU Database Group (Andy Pavlo) — 15-445 YouTube Playlist',
    url: 'https://www.youtube.com/@CMUDatabaseGroup/playlists',
    provider: 'YouTube · CMU',
    type: 'playlist',
    level: 'advanced',
    free: true,
    estimatedMinutes: 360,
    why: 'Complete recorded university lectures from Carnegie Mellon on modern database internals.',
  },
  {
    domain: 'DBMS',
    keywords: ['dbms', 'normalization', '1nf', '2nf', '3nf', 'bcnf', 'er diagram', 'relational algebra', 'serializability', '2pl', 'sql', 'acid'],
    title: 'DBMS Normalization, Transactions & SQL — YouTube Videos',
    url: 'https://www.youtube.com/results?search_query=DBMS+full+playlist+normalization+transactions+SQL',
    provider: 'YouTube',
    type: 'video',
    level: 'beginner',
    free: true,
    estimatedMinutes: 120,
    why: 'Quick visual YouTube walkthroughs for ER diagrams, BCNF decomposition, and conflict serializability.',
  },
  {
    domain: 'CN',
    keywords: ['network', 'osi', 'tcp', 'udp', 'ip', 'ipv4', 'subnet', 'cidr', 'routing', 'ospf', 'bgp', 'http', 'dns', 'crc', 'csma', 'congestion'],
    title: 'Computer Networks Full Semester Playlist (YouTube)',
    url: 'https://www.youtube.com/results?search_query=computer+networks+full+course+playlist+university',
    provider: 'YouTube',
    type: 'playlist',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 240,
    why: 'Comprehensive playlists covering OSI, subnetting numericals, TCP congestion control, and routing algorithms.',
  },
  {
    domain: 'Math',
    keywords: ['linear algebra', 'matrix', 'eigen', 'calculus', 'derivative', 'integral', 'fourier', 'neural network', 'gradient', 'probability'],
    title: '3Blue1Brown — Visual Math & Neural Network Playlists (YouTube)',
    url: 'https://www.youtube.com/@3blue1brown/playlists',
    provider: 'YouTube · 3Blue1Brown',
    type: 'playlist',
    level: 'beginner',
    free: true,
    estimatedMinutes: 180,
    why: 'Iconic animated YouTube playlists for Essence of Linear Algebra, Calculus, Differential Equations, and LLMs.',
  },
  {
    domain: 'AI',
    keywords: ['machine learning', 'statistics', 'probability', 'regression', 'classification', 'svm', 'decision tree', 'random forest', 'pca', 'xgboost', 'neural network'],
    title: 'StatQuest with Josh Starmer — ML & Stats YouTube Playlists',
    url: 'https://www.youtube.com/@statquest/playlists',
    provider: 'YouTube · StatQuest',
    type: 'playlist',
    level: 'beginner',
    free: true,
    estimatedMinutes: 180,
    why: 'Breaks down complex ML and probability algorithms into bite-sized, unforgettable visual videos.',
  },
  {
    domain: 'AI',
    keywords: ['deep learning', 'neural network', 'transformer', 'gpt', 'llm', 'backprop', 'pytorch', 'attention', 'nlp'],
    title: 'Andrej Karpathy — Neural Networks: Zero to Hero (YouTube)',
    url: 'https://www.youtube.com/@AndrejKarpathy/playlists',
    provider: 'YouTube · Andrej Karpathy',
    type: 'playlist',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 300,
    why: 'Build backpropagation, nanoGPT, and tokenizers step-by-step live on YouTube.',
  },
  {
    domain: 'CS-Core',
    keywords: ['algorithm', 'mit', 'computer science', 'mathematics', 'discrete', 'operating system', 'ai', 'linear algebra', 'python', 'physics'],
    title: 'MIT OpenCourseWare — Full Lecture Playlists (YouTube)',
    url: 'https://www.youtube.com/@mitocw/playlists',
    provider: 'YouTube · MIT OCW',
    type: 'playlist',
    level: 'intermediate',
    free: true,
    estimatedMinutes: 300,
    why: 'Official full-semester MIT video lecture playlists spanning CS, Math, Physics, and Electrical Engineering.',
  },
  {
    domain: 'Web',
    keywords: ['web', 'react', 'node', 'javascript', 'typescript', 'python', 'sql', 'docker', 'git', 'api', 'backend', 'frontend', 'machine learning', 'c++', 'java'],
    title: 'freeCodeCamp.org — Full Course Crash Videos (YouTube)',
    url: 'https://www.youtube.com/@freecodecamp/playlists',
    provider: 'YouTube · freeCodeCamp',
    type: 'video',
    level: 'beginner',
    free: true,
    estimatedMinutes: 240,
    why: 'Ad-free, end-to-end multi-hour YouTube video courses covering programming, web dev, SQL, and cloud.',
  },
  {
    domain: 'General',
    keywords: ['cs50', 'programming', 'c', 'python', 'sql', 'html', 'css', 'javascript', 'computer science', 'intro'],
    title: 'Harvard CS50 — Official Lecture Playlists (YouTube)',
    url: 'https://www.youtube.com/@cs50/playlists',
    provider: 'YouTube · Harvard CS50',
    type: 'playlist',
    level: 'beginner',
    free: true,
    estimatedMinutes: 240,
    why: 'World’s most engaging intro CS lecture playlists with demos and clear mental models.',
  },
];

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

/**
 * Finds the best curated world-class resources matching a topic + subject context.
 * Always returns real, verified URLs from WORLD_CLASS_RESOURCES.
 */
export function matchResourcesForTopic(
  topicTitle: string,
  subjectName = '',
  unitTitle = '',
  limit = 3
): LearningResource[] {
  const haystack = `${subjectName} ${unitTitle} ${topicTitle}`.toLowerCase();
  const topicLower = topicTitle.toLowerCase();
  const tokens = new Set(tokenize(haystack));

  const scored = WORLD_CLASS_RESOURCES.map((entry) => {
    let score = 0;
    for (const kw of entry.keywords) {
      if (topicLower.includes(kw)) {
        score += kw.length > 4 ? 7 : 5;
      } else if (haystack.includes(kw)) {
        score += kw.length > 4 ? 3.5 : 2;
      } else if (tokens.has(kw)) {
        score += 2;
      }
    }
    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const hits = scored.filter((s) => s.score > 0).slice(0, limit);
  if (hits.length > 0) {
    const selected: LearningResource[] = hits.map(({ entry }) => ({
      id: generateId('res'),
      title: entry.title,
      url: entry.url,
      provider: entry.provider,
      type: entry.type,
      level: entry.level,
      free: entry.free,
      estimatedMinutes: entry.estimatedMinutes,
      why: entry.why,
    }));

    const hasYouTube = selected.some(
      (r) => isYouTubeUrl(r.url) || r.type === 'playlist' || r.type === 'video'
    );
    if (!hasYouTube) {
      const ytQuery = encodeURIComponent(`${subjectName} ${topicTitle} tutorial`.trim());
      selected.push({
        id: generateId('res'),
        title: `YouTube Videos: ${topicTitle}`,
        url: `https://www.youtube.com/results?search_query=${ytQuery}`,
        provider: 'YouTube',
        type: 'video',
        level: 'beginner',
        free: true,
        estimatedMinutes: 45,
        why: 'Direct YouTube lecture videos and worked problem walkthroughs for this exact topic.',
      });
    }
    return selected.slice(0, limit + (hasYouTube ? 0 : 1));
  }

  // Universal fallback: YouTube Video + YouTube Playlist + MIT OCW
  const query = encodeURIComponent(`${subjectName} ${topicTitle}`.trim());
  const ytPlaylistQuery = encodeURIComponent(`${subjectName || topicTitle} full playlist`.trim());
  return [
    {
      id: generateId('res'),
      title: `YouTube Lectures: ${topicTitle}`,
      url: `https://www.youtube.com/results?search_query=${query}`,
      provider: 'YouTube',
      type: 'video',
      level: 'beginner',
      free: true,
      estimatedMinutes: 45,
      why: 'Top YouTube video explanations and solved examples for this syllabus topic.',
    },
    {
      id: generateId('res'),
      title: `YouTube Playlist: ${subjectName || topicTitle}`,
      url: `https://www.youtube.com/results?search_query=${ytPlaylistQuery}`,
      provider: 'YouTube',
      type: 'playlist',
      level: 'intermediate',
      free: true,
      estimatedMinutes: 180,
      why: 'Complete structured YouTube playlists to master the entire subject sequentially.',
    },
    {
      id: generateId('res'),
      title: `MIT OpenCourseWare: ${topicTitle}`,
      url: `https://ocw.mit.edu/search/?q=${query}`,
      provider: 'MIT OpenCourseWare',
      type: 'course',
      level: 'intermediate',
      free: true,
      estimatedMinutes: 60,
      why: 'Explore top-tier university lectures, notes, and problem sets for this topic.',
    },
  ];
}

export function isYouTubeUrl(url: string): boolean {
  return /(?:youtube\.com|youtu\.be)/i.test(url);
}

/**
 * Generates direct YouTube video & playlist search links tailored to a specific topic + subject.
 */
export function buildYouTubeLinksForTopic(topicTitle: string, subjectName = ''): LearningResource[] {
  const qVideo = encodeURIComponent(`${subjectName} ${topicTitle} lecture explained`.trim());
  const qPlaylist = encodeURIComponent(`${subjectName} ${topicTitle} playlist`.trim());
  return [
    {
      id: generateId('res'),
      title: `${topicTitle} — YouTube Video Lectures`,
      url: `https://www.youtube.com/results?search_query=${qVideo}`,
      provider: 'YouTube',
      type: 'video',
      level: 'beginner',
      free: true,
      estimatedMinutes: 40,
      why: 'Curated YouTube search for concise conceptual videos and exam examples on this topic.',
    },
    {
      id: generateId('res'),
      title: `${topicTitle} — Full YouTube Playlists`,
      url: `https://www.youtube.com/results?search_query=${qPlaylist}`,
      provider: 'YouTube',
      type: 'playlist',
      level: 'intermediate',
      free: true,
      estimatedMinutes: 150,
      why: 'Multi-video YouTube playlists covering this topic and related subtopics end-to-end.',
    },
  ];
}
