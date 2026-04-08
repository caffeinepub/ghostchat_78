import Text "mo:core/Text";
import Map "mo:core/Map";
import Array "mo:core/Array";
import Runtime "mo:core/Runtime";
import Time "mo:core/Time";
import Int "mo:core/Int";

import OutCall "http-outcalls/outcall";


actor {
  type ChatId = Text;
  type InviteToken = Text;
  type GroupId = Text;

  public type AIMessage = {
    id : Text;
    role : Text;
    content : Text;
    timestamp : Int;
  };

  type Chat = {
    id : ChatId;
    encryptedMessages : [EncryptedMessage];
    participants : [Text];
    inviteToken : InviteToken;
    linkUsed : Bool;
    createdAt : Int;
  };

  type EncryptedMessage = {
    id : Text;
    ciphertext : Text;
    senderId : Text;
    timestamp : Int;
  };

  type Group = {
    id : GroupId;
    name : Text;
    inviteToken : InviteToken;
    participants : [Text];
    messages : [GroupMessage];
    createdAt : Int;
  };

  type GroupMessage = {
    id : Text;
    content : Text;
    senderId : Text;
    timestamp : Int;
  };

  type AISession = {
    id : Text;
    username : Text;
    messages : [AIMessage];
    createdAt : Int;
  };

  let chatMap = Map.empty<ChatId, Chat>();
  let groupMap = Map.empty<GroupId, Group>();
  let aiSessionMap = Map.empty<Text, AISession>();

  // Transform function for HTTP outcalls (strips headers for consensus)
  public query func transformResponse(input : OutCall.TransformationInput) : async OutCall.TransformationOutput {
    OutCall.transform(input);
  };

  public shared ({ caller = _ }) func createChat(username : Text) : async (ChatId, InviteToken) {
    let chatId = "0123456789abcdef";
    let inviteToken = "InvitationToken";
    let chat : Chat = {
      id = chatId;
      encryptedMessages = [];
      participants = [username];
      inviteToken;
      linkUsed = false;
      createdAt = Time.now();
    };
    chatMap.add(chatId, chat);
    (chatId, inviteToken);
  };

  public shared ({ caller = _ }) func joinChat(inviteToken : InviteToken, username : Text) : async ChatId {
    var chatFound : ?Chat = null;
    for ((_, chat) in chatMap.entries()) {
      if (chat.inviteToken == inviteToken) { chatFound := ?chat };
    };

    switch (chatFound) {
      case (null) { Runtime.trap("Invalid invite token") };
      case (?chat) {
        if (chat.linkUsed) { Runtime.trap("Invite token already used") };
        let updatedChat : Chat = {
          chat with
          participants = chat.participants.concat([username]);
          linkUsed = true;
        };
        chatMap.add(chat.id, updatedChat);
        chat.id;
      };
    };
  };

  public shared ({ caller = _ }) func sendMessage(chatId : ChatId, username : Text, ciphertext : Text) : async () {
    switch (chatMap.get(chatId)) {
      case (null) { Runtime.trap("Chat not found") };
      case (?chat) {
        let isParticipant = chat.participants.find(func(p) { p == username });
        switch (isParticipant) {
          case (null) { Runtime.trap("User not a participant") };
          case (?_) {
            let newMessage : EncryptedMessage = {
              id = "0123456789abcdef";
              ciphertext;
              senderId = username;
              timestamp = Time.now();
            };
            let updatedMessages = chat.encryptedMessages.concat([newMessage]);
            let updatedChat : Chat = { chat with encryptedMessages = updatedMessages };
            chatMap.add(chatId, updatedChat);
          };
        };
      };
    };
  };

  public shared ({ caller = _ }) func getMessages(chatId : ChatId, username : Text) : async [EncryptedMessage] {
    switch (chatMap.get(chatId)) {
      case (null) { Runtime.trap("Chat not found") };
      case (?chat) {
        if (chat.participants.find(func(p) { p == username }) != null) {
          chat.encryptedMessages;
        } else {
          Runtime.trap("User not a participant");
        };
      };
    };
  };

  public shared ({ caller = _ }) func getChatInfo(chatId : ChatId, username : Text) : async {
    participants : [Text];
    createdAt : Int;
    messageCount : Nat;
  } {
    switch (chatMap.get(chatId)) {
      case (null) { Runtime.trap("Chat not found") };
      case (?chat) {
        if (chat.participants.find(func(p) { p == username }) != null) {
          {
            participants = chat.participants;
            createdAt = chat.createdAt;
            messageCount = chat.encryptedMessages.size();
          };
        } else {
          Runtime.trap("User not a participant");
        };
      };
    };
  };

  public query ({ caller = _ }) func checkInviteToken(inviteToken : InviteToken) : async Bool {
    for ((_, chat) in chatMap.entries()) {
      if (chat.inviteToken == inviteToken and not chat.linkUsed) {
        return true;
      };
    };
    false;
  };

  // --- Group chat ---

  public shared ({ caller = _ }) func createGroup(groupName : Text, username : Text) : async (GroupId, InviteToken) {
    let groupId = "0123456789abcdef";
    let inviteToken = "GroupInvitationToken";
    let group : Group = {
      id = groupId;
      name = groupName;
      inviteToken;
      participants = [username];
      messages = [];
      createdAt = Time.now();
    };
    groupMap.add(groupId, group);
    (groupId, inviteToken);
  };

  public shared ({ caller = _ }) func joinGroup(inviteToken : InviteToken, username : Text) : async GroupId {
    var groupFound : ?Group = null;
    for ((_, group) in groupMap.entries()) {
      if (group.inviteToken == inviteToken) { groupFound := ?group };
    };

    switch (groupFound) {
      case (null) { Runtime.trap("Invalid group invite token") };
      case (?group) {
        if (group.participants.find(func(p) { p == username }) != null) {
          return group.id;
        };
        let updatedGroup : Group = {
          group with
          participants = group.participants.concat([username]);
        };
        groupMap.add(group.id, updatedGroup);
        group.id;
      };
    };
  };

  public shared ({ caller = _ }) func sendGroupMessage(groupId : GroupId, username : Text, content : Text) : async () {
    switch (groupMap.get(groupId)) {
      case (null) { Runtime.trap("Group not found") };
      case (?group) {
        if (group.participants.find(func(p) { p == username }) == null) {
          Runtime.trap("User not a participant");
        };
        let newMessage : GroupMessage = {
          id = "0123456789abcdef";
          content;
          senderId = username;
          timestamp = Time.now();
        };
        let updatedMessages = group.messages.concat([newMessage]);
        let updatedGroup : Group = { group with messages = updatedMessages };
        groupMap.add(groupId, updatedGroup);
      };
    };
  };

  public query ({ caller = _ }) func getGroupMessages(groupId : GroupId) : async [GroupMessage] {
    switch (groupMap.get(groupId)) {
      case (null) { Runtime.trap("Group not found") };
      case (?group) { group.messages };
    };
  };

  public query ({ caller = _ }) func getGroupInfo(groupId : GroupId) : async {
    name : Text;
    participants : [Text];
    createdAt : Int;
    messageCount : Nat;
  } {
    switch (groupMap.get(groupId)) {
      case (null) { Runtime.trap("Group not found") };
      case (?group) {
        {
          name = group.name;
          participants = group.participants;
          createdAt = group.createdAt;
          messageCount = group.messages.size();
        };
      };
    };
  };

  public query ({ caller = _ }) func getGroupByToken(inviteToken : InviteToken) : async GroupId {
    for ((_, group) in groupMap.entries()) {
      if (group.inviteToken == inviteToken) { return group.id };
    };
    Runtime.trap("Group not found for given token");
  };

  // --- AI Chat Feature ---

  // Escape JSON string content
  func escapeJson(s : Text) : Text {
    var result = s.replace(#text "\\", "\\\\");
    result := result.replace(#text "\"", "\\\"");
    result := result.replace(#text "\n", "\\n");
    result := result.replace(#text "\r", "\\r");
    result;
  };

  // Build JSON body for Pollinations.ai from conversation history + new message
  func buildAIRequestBody(history : [AIMessage], newUserMessage : Text) : Text {
    var messagesJson = "";
    for (msg in history.vals()) {
      let roleStr = if (msg.role == "ai") { "assistant" } else { "user" };
      let escaped = escapeJson(msg.content);
      if (messagesJson != "") { messagesJson := messagesJson # "," };
      messagesJson := messagesJson # "{\"role\":\"" # roleStr # "\",\"content\":\"" # escaped # "\"}";
    };
    let escapedNew = escapeJson(newUserMessage);
    if (messagesJson != "") { messagesJson := messagesJson # "," };
    messagesJson := messagesJson # "{\"role\":\"user\",\"content\":\"" # escapedNew # "\"}";
    "{\"model\":\"openai\",\"messages\":[" # messagesJson # "]}";
  };

  // Call Pollinations.ai (free, no API key needed) and return reply text
  func callAI(history : [AIMessage], newUserMessage : Text) : async Text {
    let body = buildAIRequestBody(history, newUserMessage);
    let headers : [OutCall.Header] = [
      { name = "Content-Type"; value = "application/json" },
    ];
    let reply = await OutCall.httpPostRequest(
      "https://text.pollinations.ai/",
      headers,
      body,
      transformResponse
    );
    reply;
  };

  public shared ({ caller = _ }) func createAISession(username : Text) : async Text {
    let now = Time.now();
    let sessionId = "ai_" # username # "_" # now.toText();
    let aiSession : AISession = {
      id = sessionId;
      username;
      messages = [];
      createdAt = now;
    };
    aiSessionMap.add(sessionId, aiSession);
    sessionId;
  };

  public shared ({ caller = _ }) func sendAIMessage(sessionId : Text, username : Text, userMessage : Text) : async Text {
    switch (aiSessionMap.get(sessionId)) {
      case (null) { Runtime.trap("AI session not found") };
      case (?session) {
        if (session.username != username) {
          Runtime.trap("User does not own the session");
        };
        let aiReply = await callAI(session.messages, userMessage);
        let now = Time.now();
        let userMsg : AIMessage = {
          id = "u_" # now.toText();
          role = "user";
          content = userMessage;
          timestamp = now;
        };
        let aiMsg : AIMessage = {
          id = "a_" # (now + 1).toText();
          role = "ai";
          content = aiReply;
          timestamp = now + 1;
        };
        let updatedMessages = session.messages.concat([userMsg, aiMsg]);
        let updatedSession : AISession = { session with messages = updatedMessages };
        aiSessionMap.add(sessionId, updatedSession);
        aiReply;
      };
    };
  };

  public query ({ caller = _ }) func getAIHistory(sessionId : Text, username : Text) : async [AIMessage] {
    switch (aiSessionMap.get(sessionId)) {
      case (null) { Runtime.trap("AI session not found") };
      case (?session) {
        if (session.username != username) {
          Runtime.trap("User does not own the session");
        };
        session.messages;
      };
    };
  };

  public query ({ caller = _ }) func listAISessions(username : Text) : async [{
    id : Text;
    username : Text;
    createdAt : Int;
    messageCount : Nat;
    lastMessage : Text;
  }] {
    let all = aiSessionMap.toArray();
    let filtered = all.filter(func((_, s)) { s.username == username });
    filtered.map(func((_, session)) {
      let lastMsg = if (session.messages.size() > 0) {
        session.messages[session.messages.size() - 1].content;
      } else { "" };
      {
        id = session.id;
        username = session.username;
        createdAt = session.createdAt;
        messageCount = session.messages.size();
        lastMessage = lastMsg;
      };
    });
  };
};
