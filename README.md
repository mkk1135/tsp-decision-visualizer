# Traveling Salesman Problem: Proof, Design, and Interactive System

## Course Information

School of Engineering, Applied Sciences and Technology
Course: BCS 309 – Algorithms I
Semester: Spring 2026
Instructor: Dr. Arash Kermani

Student Name: AlKhyeli, Mubarak Nasser Ali Suroud

---

## 1. Overview

This project studies the Traveling Salesman Problem from both theoretical and practical perspectives.

The work combines:

* Formal NP-completeness proof
* Algorithm design and implementation
* Interactive visualization system

The system focuses on the decision version of TSP. It answers whether a tour exists with total cost less than or equal to a given bound B.

The project includes four main components:

* Algorithm visualizer
* NP-completeness proof
* Comparison mode
* Educational content

---

## 2. Problem Definition

The Traveling Salesman Problem is defined on a set of cities represented as vertices in a graph.

Each pair of cities has an associated distance.

A valid solution is a tour that:

* Visits each city exactly once
* Returns to the starting city

The total cost is the sum of all distances in the tour.

This project focuses on the decision version:
Given a bound B, determine whether a tour exists with total cost ≤ B.

---

## 3. NP-Completeness Proof

The project proves that the decision version of TSP is NP-complete.

### Membership in NP

A certificate is a proposed tour.

Verification includes:

* Checking each city appears exactly once
* Computing total cost
* Comparing with bound B

These steps run in linear time.

### NP-Hardness

The proof reduces the Hamiltonian Cycle problem to TSP.

Construction:

* Build a complete graph
* Assign weight 1 to existing edges
* Assign weight 2 to missing edges
* Set bound B = n

Correctness:

* A Hamiltonian cycle produces a tour with cost n
* Any tour with cost ≤ n must use only weight 1 edges

This establishes equivalence.

### Conclusion

TSP Decision is:

* In NP
* NP-hard

Therefore, it is NP-complete.

---

## 4. Educational Content

The system includes a section that explains algorithm behavior and complexity.

It presents:

* Growth comparison between factorial and polynomial time
* Explanation of greedy and local search methods
* Approximation ratio concept

A visual example shows how greedy approaches can fail.

This section supports understanding before using the interactive tools.

---

## 5. Algorithms Implemented

### Brute Force

* Generates all possible tours
* Fixes one city to reduce duplicates
* Guarantees optimal solution
* Time complexity: O((n−1)!)

---

### Nearest Neighbor

* Greedy strategy
* Selects closest unvisited city
* Fast but may produce suboptimal results
* Time complexity: O(n²)

---

### 2-Opt Improvement

* Improves an existing tour
* Swaps edges to reduce total cost
* Removes crossings
* Repeats until no improvement

---

## 6. Algorithm Visualizer

The visualizer allows users to run algorithms step by step.

Features:

* Random and preset city generation
* Manual city placement
* Step-by-step execution
* Live cost and operation tracking

This helps users understand how each algorithm constructs a solution.

---

## 7. Comparison Mode

This mode compares two approaches on the same input.

* Brute force provides the optimal solution
* NN + 2-Opt provides a practical solution

The system displays:

* Tour cost
* Approximation ratio
* Computation effort

This ensures fair and meaningful comparison.

---

## 8. System Behavior and Observations

The system demonstrates key behaviors:

* Heuristics often perform close to optimal on random inputs
* Greedy methods fail on specific layouts
* 2-Opt improves solutions but does not guarantee optimality
* Brute force always finds the best solution

Performance depends on input structure.

---

## 9. Complexity and Trade-offs

The project highlights the trade-off between accuracy and efficiency.

* Brute force is exact but slow
* Nearest Neighbor is fast but may be inaccurate
* 2-Opt improves quality with reasonable cost

This reflects the nature of NP-complete problems.

---

## 10. Design Decisions

Key design choices include:

* Fixing the starting city in brute force
* Using Euclidean distance
* Enforcing identical inputs in comparison mode
* Separating visualization and educational content

These choices ensure clarity and correctness.

---

## 11. How to Run

### Option 1: Live Demo

https://mkk1135.github.io/tsp-decision-visualizer/

### Option 2: Local Setup

1. Open project in VS Code
2. Install Live Server extension
3. Open index.html with Live Server

Avoid opening with file:// due to browser restrictions.

---

## 12. Project Structure

```plaintext
project-folder/
│
├── index.html
├── style.css
├── script.js
└── README.md
```

---

## 13. Conclusion

This project connects theoretical complexity with practical algorithm behavior.

The NP-completeness proof explains why the problem is difficult.

The implemented algorithms show different solution strategies.

The interactive system allows direct observation of their performance.

The results demonstrate that exact solutions are computationally expensive, while heuristic approaches provide practical alternatives.
