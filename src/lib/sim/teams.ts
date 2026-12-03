import type { Team } from "@/lib/types";

export const MUMBAI_MARINERS: Team = {
  id: "mm",
  name: "Mumbai Mariners",
  shortName: "MM",
  primaryColor: "#38BDF8",
  players: [
    { id: "mm-1", name: "Rohan Verma", shortName: "R. Verma", role: "BAT", teamId: "mm" },
    { id: "mm-2", name: "Dev Patel", shortName: "D. Patel", role: "WK", teamId: "mm" },
    { id: "mm-3", name: "Aarav Deshmukh", shortName: "A. Deshmukh", role: "BAT", teamId: "mm" },
    { id: "mm-4", name: "Kabir Nair", shortName: "K. Nair", role: "ALL", teamId: "mm" },
    { id: "mm-5", name: "Zaid Shaikh", shortName: "Z. Shaikh", role: "BAT", teamId: "mm" },
    { id: "mm-6", name: "Neel Kulkarni", shortName: "N. Kulkarni", role: "ALL", teamId: "mm" },
    { id: "mm-7", name: "Tushar Rao", shortName: "T. Rao", role: "ALL", teamId: "mm" },
    { id: "mm-8", name: "Harsh Solanki", shortName: "H. Solanki", role: "BOWL", teamId: "mm" },
    { id: "mm-9", name: "Vikram Bedi", shortName: "V. Bedi", role: "BOWL", teamId: "mm" },
    { id: "mm-10", name: "Arjun Menon", shortName: "A. Menon", role: "BOWL", teamId: "mm" },
    { id: "mm-11", name: "Pranav Iyer", shortName: "P. Iyer", role: "BOWL", teamId: "mm" }
  ]
};

export const DELHI_DYNAMOS: Team = {
  id: "dd",
  name: "Delhi Dynamos",
  shortName: "DD",
  primaryColor: "#F59E0B",
  players: [
    { id: "dd-1", name: "Ishaan Kapoor", shortName: "I. Kapoor", role: "BAT", teamId: "dd" },
    { id: "dd-2", name: "Yash Malhotra", shortName: "Y. Malhotra", role: "WK", teamId: "dd" },
    { id: "dd-3", name: "Samarth Gill", shortName: "S. Gill", role: "BAT", teamId: "dd" },
    { id: "dd-4", name: "Raghav Tiwari", shortName: "R. Tiwari", role: "ALL", teamId: "dd" },
    { id: "dd-5", name: "Kunal Chawla", shortName: "K. Chawla", role: "BAT", teamId: "dd" },
    { id: "dd-6", name: "Manav Sethi", shortName: "M. Sethi", role: "ALL", teamId: "dd" },
    { id: "dd-7", name: "Aditya Joshi", shortName: "A. Joshi", role: "ALL", teamId: "dd" },
    { id: "dd-8", name: "Nitin Rawat", shortName: "N. Rawat", role: "BOWL", teamId: "dd" },
    { id: "dd-9", name: "Farhan Qureshi", shortName: "F. Qureshi", role: "BOWL", teamId: "dd" },
    { id: "dd-10", name: "Siddharth Bose", shortName: "S. Bose", role: "BOWL", teamId: "dd" },
    { id: "dd-11", name: "Omkar Shinde", shortName: "O. Shinde", role: "BOWL", teamId: "dd" }
  ]
};

export const TEAMS: [Team, Team] = [MUMBAI_MARINERS, DELHI_DYNAMOS];

export function getPlayerById(id: string) {
  for (const team of TEAMS) {
    const found = team.players.find((p) => p.id === id);
    if (found) return found;
  }
  return null;
}

export function getTeamById(id: string) {
  return TEAMS.find((t) => t.id === id) ?? MUMBAI_MARINERS;
}

