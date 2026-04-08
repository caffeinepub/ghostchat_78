import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface EncryptedMessage {
    id: string;
    ciphertext: string;
    timestamp: bigint;
    senderId: string;
}
export interface AIMessage {
    id: string;
    content: string;
    role: string;
    timestamp: bigint;
}
export interface GroupMessage {
    id: string;
    content: string;
    timestamp: bigint;
    senderId: string;
}
export type ChatId = string;
export type InviteToken = string;
export type GroupId = string;
export interface backendInterface {
    checkInviteToken(inviteToken: InviteToken): Promise<boolean>;
    createAISession(username: string): Promise<string>;
    createChat(username: string): Promise<[ChatId, InviteToken]>;
    createGroup(groupName: string, username: string): Promise<[GroupId, InviteToken]>;
    getAIHistory(sessionId: string, username: string): Promise<Array<AIMessage>>;
    getChatInfo(chatId: ChatId, username: string): Promise<{
        participants: Array<string>;
        createdAt: bigint;
        messageCount: bigint;
    }>;
    getGroupByToken(inviteToken: InviteToken): Promise<GroupId>;
    getGroupInfo(groupId: GroupId): Promise<{
        participants: Array<string>;
        name: string;
        createdAt: bigint;
        messageCount: bigint;
    }>;
    getGroupMessages(groupId: GroupId): Promise<Array<GroupMessage>>;
    getMessages(chatId: ChatId, username: string): Promise<Array<EncryptedMessage>>;
    joinChat(inviteToken: InviteToken, username: string): Promise<ChatId>;
    joinGroup(inviteToken: InviteToken, username: string): Promise<GroupId>;
    listAISessions(username: string): Promise<Array<{
        id: string;
        username: string;
        createdAt: bigint;
        lastMessage: string;
        messageCount: bigint;
    }>>;
    makeAIRequestHelper(messages: Array<AIMessage>): Promise<string>;
    sendAIMessage(sessionId: string, username: string, userMessage: string): Promise<string>;
    sendGroupMessage(groupId: GroupId, username: string, content: string): Promise<void>;
    sendMessage(chatId: ChatId, username: string, ciphertext: string): Promise<void>;
}
